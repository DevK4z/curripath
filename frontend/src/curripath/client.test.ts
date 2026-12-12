import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, CurriPathApi, formatApiError } from './client.ts';

test('CurriPathApi attaches bearer token and parses JSON responses', async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify([{ id: 'vju_cse', name: 'BCSE' }]), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  const api = new CurriPathApi('http://localhost:8000', fakeFetch);
  api.setToken('jwt-token-123');
  const list = await api.listCurricula();

  assert.equal(list.length, 1);
  assert.equal(list[0].id, 'vju_cse');
  assert.equal(calls[0].url, 'http://localhost:8000/api/v1/curricula');
  const headers = new Headers(calls[0].init?.headers);
  assert.equal(headers.get('Authorization'), 'Bearer jwt-token-123');
});

test('CurriPathApi surfaces structured Vietnamese 422 validation errors', async () => {
  const fakeFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        detail: {
          message: 'Dữ liệu chương trình đào tạo không hợp lệ.',
          issues: [{ row: 2, field: 'credits', message: 'Số tín chỉ phải > 0' }],
        },
      }),
      { status: 422, headers: { 'content-type': 'application/json' } },
    );

  const api = new CurriPathApi('http://localhost:8000', fakeFetch);
  await assert.rejects(
    () => api.schedule('vju_cse', { algorithm: 'list_heuristic' }),
    (err: unknown) => {
      if (!(err instanceof ApiError)) return false;
      assert.equal(err.status, 422);
      assert.equal(err.issues.length, 1);
      assert.match(formatApiError(err), /dòng 2/i);
      return true;
    },
  );
});

test('CurriPathApi downloads PDF as Blob', async () => {
  const fakeFetch: typeof fetch = async () =>
    new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), {
      status: 200,
      headers: { 'content-type': 'application/pdf' },
    });

  const api = new CurriPathApi('http://localhost:8000', fakeFetch);
  const blob = await api.exportPdf({
    title: 'Lộ trình',
    curriculum_id: 'vju_cse',
    semesters: [['CSE1002']],
  });
  assert.equal(blob.size, 5);
});

test('CurriPathApi normalizes trailing /api and /api/v1 in baseUrl', async () => {
  const urls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ status: 'ok' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  const api = new CurriPathApi('https://curripath-api.onrender.com/api/', fakeFetch);
  await api.health();
  assert.equal(urls[0], 'https://curripath-api.onrender.com/api/v1/health');

  const proxyApi = new CurriPathApi('/curripath-api/', fakeFetch);
  await proxyApi.health();
  assert.equal(urls[1], '/curripath-api/v1/health');
});
