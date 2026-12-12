import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createApp } from './src/app.js';
import { BusyError, createGate, rateLimit, trustProxy } from './src/guard.js';

async function serve(app: express.Express) {
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const close = async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); };
  return { url: `http://127.0.0.1:${port}`, close };
}

test('LocalRunner refuses proxied requests but still serves direct local development', async () => {
  const saved = process.env.RUNNER, savedNode = process.env.NODE_ENV;
  process.env.RUNNER = 'local'; process.env.NODE_ENV = 'test';
  const { url, close } = await serve(createApp());
  // Mode "run" stops at the Docker check without compiling, so it proves the guard let the request through.
  const body = JSON.stringify({ code: 'int main(){}', stdin: '', language: 'cpp', mode: 'run' });
  const post = (headers: Record<string, string> = {}) =>
    fetch(`${url}/api/v1/runs`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body });
  try {
    for (const header of [{ 'cf-connecting-ip': '203.0.113.7' }, { 'x-forwarded-for': '203.0.113.7' }, { forwarded: 'for=203.0.113.7' }]) {
      const res = await post(header);
      assert.equal(res.status, 503, JSON.stringify(header));
      const problem = await res.json();
      assert.equal(problem.code, 'local_runner_not_public');
      assert.match(problem.detail, /RUNNER=docker/);
    }
    const direct = await post();
    assert.equal(direct.status, 422);
    assert.equal((await direct.json()).code, 'mode_unavailable');
  } finally {
    await close();
    if (saved === undefined) delete process.env.RUNNER; else process.env.RUNNER = saved;
    if (savedNode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = savedNode;
  }
});

async function limited(env: Record<string, string>, limit: number, body: (get: (headers: Record<string, string>) => Promise<Response>, advance: (ms: number) => void) => Promise<void>) {
  const saved = { ...process.env };
  for (const key of ['TRUST_PROXY', 'TRUST_CLOUDFLARE', 'RENDER']) delete process.env[key];
  Object.assign(process.env, env);
  let now = 1_000;
  const app = express();
  app.set('trust proxy', trustProxy());
  app.use(rateLimit(limit, 60_000, () => now));
  app.get('/', (_req, res) => { res.json({ ok: true }); });
  const { url, close } = await serve(app);
  try { await body(headers => fetch(url, { headers }), ms => { now += ms; }); }
  finally { await close(); process.env = saved; }
}

test('visitors behind one proxy have separate budgets that reset after the window', () => limited({ TRUST_PROXY: '1' }, 2, async (get, advance) => {
  const one = { 'x-forwarded-for': '198.51.100.1' }, two = { 'x-forwarded-for': '198.51.100.2' };
  assert.equal((await get(one)).status, 200);
  assert.equal((await get(one)).status, 200);
  const refused = await get(one);
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get('retry-after'), '60');
  assert.match(refused.headers.get('content-type') ?? '', /application\/problem\+json/);
  assert.match((await refused.json()).detail, /60 giây/);
  assert.equal((await get(two)).status, 200, 'another visitor has its own budget');
  advance(60_000);
  assert.equal((await get(one)).status, 200);
}));

test('headers a visitor invents do not buy a new budget', async () => {
  await limited({ TRUST_PROXY: '1' }, 1, async get => {
    const real = '198.51.100.1';
    assert.equal((await get({ 'x-forwarded-for': real })).status, 200);
    assert.equal((await get({ 'x-forwarded-for': real, 'cf-connecting-ip': '203.0.113.1' })).status, 429, 'fake CF-Connecting-IP');
    // The proxy appends the real address after whatever the visitor sent.
    assert.equal((await get({ 'x-forwarded-for': `203.0.113.9, ${real}` })).status, 429, 'fake X-Forwarded-For entry');
  });
  await limited({ TRUST_PROXY: '0' }, 1, async get => {
    assert.equal((await get({})).status, 200);
    assert.equal((await get({ 'x-forwarded-for': '203.0.113.9' })).status, 429, 'no proxy: the header means nothing');
  });
});

test('CF-Connecting-IP counts only where Cloudflare is in front', async () => {
  for (const env of [{ TRUST_CLOUDFLARE: 'true' }, { RENDER: 'true' }]) await limited(env, 1, async get => {
    assert.equal((await get({ 'cf-connecting-ip': '198.51.100.1' })).status, 200);
    assert.equal((await get({ 'cf-connecting-ip': '198.51.100.1' })).status, 429);
    assert.equal((await get({ 'cf-connecting-ip': '198.51.100.2' })).status, 200);
  });
});

test('TRUST_PROXY defaults to one hop in production and none in development', () => {
  assert.equal(trustProxy({ NODE_ENV: 'production' }), 1);
  assert.equal(trustProxy({}), 0);
  assert.equal(trustProxy({ TRUST_PROXY: 'true' }), 1);
  assert.equal(trustProxy({ TRUST_PROXY: '2' }), 2);
  assert.equal(trustProxy({ TRUST_PROXY: '10.0.0.0/8' }), '10.0.0.0/8');
});

test('gate bounds concurrent jobs, rejects past the queue and hands slots over in order', async () => {
  const run = createGate(1, 1);
  const order: string[] = [];
  let finishFirst!: () => void;
  const first = run(() => new Promise<void>(resolve => { finishFirst = () => { order.push('first'); resolve(); }; }));
  const second = run(async () => { order.push('second'); });
  await assert.rejects(run(async () => {}), BusyError);
  assert.deepEqual(order, [], 'queued job waits for the running one');
  finishFirst();
  await Promise.all([first, second]);
  assert.deepEqual(order, ['first', 'second']);
  await run(async () => { order.push('third'); });
  await assert.rejects(run(() => Promise.reject(new Error('boom'))), /boom/);
  await run(async () => { order.push('after failure'); });
  assert.deepEqual(order, ['first', 'second', 'third', 'after failure'], 'a failed job still releases its slot');
});
