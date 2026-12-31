import { describe, expect, it, vi } from 'vitest';
import { ApiError, fetchJson } from '../src/services/apiClient';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('fetchJson', () => {
  it('正常なエンベロープを返す', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ success: true, data: { a: 1 }, source: 'test', updatedAt: '2026-12-31T00:00:00Z', error: null }),
    );
    const res = await fetchJson<{ a: number }>('/api/x', { fetchImpl: fetchImpl as typeof fetch });
    expect(res.data).toEqual({ a: 1 });
    expect(res.source).toBe('test');
  });

  it('HTTPエラーを ApiError(http) にする', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, 500));
    await expect(fetchJson('/api/x', { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: 'http',
      status: 500,
    });
  });

  it('エンベロープ不一致を invalid_response にする（架空データを返さない）', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ value: 123 }));
    await expect(fetchJson('/api/x', { fetchImpl: fetchImpl as typeof fetch })).rejects.toBeInstanceOf(ApiError);
    await expect(fetchJson('/api/x', { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: 'invalid_response',
    });
  });

  it('success=false を api_error にする', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ success: false, data: null, source: 'FRED', updatedAt: '2026-12-31T00:00:00Z', error: '取得失敗' }),
    );
    await expect(fetchJson('/api/x', { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: 'api_error',
      message: '取得失敗',
    });
  });

  it('タイムアウトを timeout にする', async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(
      fetchJson('/api/x', { fetchImpl: fetchImpl as unknown as typeof fetch, timeoutMs: 10 }),
    ).rejects.toMatchObject({ kind: 'timeout' });
  });
});
