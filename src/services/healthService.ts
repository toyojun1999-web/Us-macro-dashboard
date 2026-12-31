import { fetchJson } from './apiClient';

export interface HealthData {
  status: 'ok';
  service: string;
  version: string;
}

export function fetchHealth(signal?: AbortSignal) {
  return fetchJson<HealthData>('/api/health', { signal, timeoutMs: 10000 });
}
