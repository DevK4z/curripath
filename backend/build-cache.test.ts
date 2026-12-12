import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { buildCacheKey, takeBuild, type Jailed } from './src/runner/sandboxRunner.js';

const jailed = (stdout: string, extra: Partial<Jailed> = {}): Jailed => ({ code: 0, stdout, stderr: '', killed: false, overflow: false, ...extra });
const block = (binary: string) => { const b64 = Buffer.from(binary).toString('base64'); return `CODELENS-BUILD ${b64.length}\n${b64}\n`; };

test('the binary run.sh emits before the program is stored and removed from the output', async () => {
  const stored: Buffer[] = [];
  const result = await takeBuild(jailed(`${block('\x7fELF binary')}{"codelensDebugger":1}`), 1024, async b => { stored.push(b); });
  assert.equal(result.stdout, '{"codelensDebugger":1}');
  assert.equal(stored[0].toString(), '\x7fELF binary');
  assert.equal(result.overflow, false);
});

test('output without a block (compile errors, other runners) is left untouched', async () => {
  const compileError = jailed('{"compilationError":"x"}', { code: 65 });
  assert.equal(await takeBuild(compileError, 1024, async () => { throw new Error('nothing to store'); }), compileError);
});

test('the output limit applies to the program output only, as without the cache', async () => {
  const result = await takeBuild(jailed(`${block('bin')}${'y'.repeat(50)}`, { stderr: 'e'.repeat(10) }), 40, async () => {});
  assert.equal(result.overflow, true);
  assert.equal(result.stdout, 'y'.repeat(30));
});

test('a block cut short means the program never ran, and nothing is stored', async () => {
  let stored = false;
  const result = await takeBuild(jailed('CODELENS-BUILD 100\nabc', { killed: true }), 1024, async () => { stored = true; });
  assert.equal(result.stdout, '');
  assert.equal(stored, false);
});

test('the build is stored before the result is returned, and a failing store does not lose the result', async () => {
  let stored = false;
  await takeBuild(jailed(`${block('bin')}ok`), 1024, () => new Promise(resolve => setTimeout(() => { stored = true; resolve(null); }, 30)));
  assert.equal(stored, true);
  const kept = await takeBuild(jailed(`${block('bin')}ok`), 1024, async () => { throw new Error('disk full'); });
  assert.equal(kept.stdout, 'ok');
});

test('C++ build cache separates debug (-O0 -g) and optimized (-O2) binaries', () => {
  const code = 'int main() { return 0; }';
  const dbg17 = buildCacheKey('cpp', 'gnu++17', true, code);
  const opt17 = buildCacheKey('cpp', 'gnu++17', false, code);
  const dbg20 = buildCacheKey('cpp', 'gnu++20', true, code);
  assert.notEqual(dbg17, opt17);
  assert.notEqual(dbg17, dbg20);
  assert.equal(buildCacheKey('c', 'gnu++17', false, code), buildCacheKey('c', 'gnu++20', true, code));
});

test('debug_result.py honors soft timeLimitExceeded even when GDB exits 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'codelens-dbg-'));
  try {
    writeFileSync(join(dir, 'debug.trace'), '{"step":0,"line":27,"event":"line","callStack":[],"variables":{},"changed":[],"stdout":""}\n');
    writeFileSync(join(dir, 'debug.result'), JSON.stringify({ exitCode: 1, stepLimitExceeded: false, timeLimitExceeded: true, runtimeError: null }));
    const out = execFileSync('python3', [resolve('..', 'runner', 'debug_result.py'), '0'], { cwd: dir, encoding: 'utf8' });
    const parsed = JSON.parse(out);
    assert.equal(parsed.timeLimitExceeded, true);
    assert.equal(parsed.stepLimitExceeded, false);
    assert.equal(parsed.trace.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
