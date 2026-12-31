import type { ApiEnvelope } from '../types/market';

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid_response' | 'api_error';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

function isEnvelope(v: unknown): v is ApiEnvelope<unknown> {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.success === 'boolean' &&
    'data' in o &&
    typeof o.source === 'string' &&
    typeof o.updatedAt === 'string' &&
    (o.error === null || typeof o.error === 'string')
  );
}

export interface FetchJsonOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/**
 * 共通API取得。エンベロープ形式（success/data/source/updatedAt/error）を検証し、
 * 失敗時は架空の値を返さず ApiError を投げる。
 */
export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<ApiEnvelope<T>> {
  const timeoutMs = options.timeoutMs ?? 15000;
  const doFetch = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onOuterAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onOuterAbort, { once: true });

  let res: Response;
  try {
    res = await doFetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
  } catch (err) {
    if (controller.signal.aborted && !options.signal?.aborted) {
      throw new ApiError('timeout', `データ取得がタイムアウトしました（${timeoutMs}ms）: ${url}`);
    }
    throw new ApiError('network', `ネットワークエラー: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onOuterAbort);
  }

  if (!res.ok) {
    throw new ApiError('http', `APIエラー（HTTP ${res.status}）: ${url}`, res.status);
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ApiError('invalid_response', `API応答がJSONではありません: ${url}`);
  }
  if (!isEnvelope(body)) {
    throw new ApiError('invalid_response', `API応答の形式が不正です（エンベロープ不一致）: ${url}`);
  }
  if (!body.success) {
    throw new ApiError('api_error', body.error ?? 'APIがエラーを返しました');
  }
  return body as ApiEnvelope<T>;
}
