import { fetchJson } from './apiClient';
import type { SeriesBundle } from '../types/series';

export function fetchMarket(signal?: AbortSignal) {
  return fetchJson<SeriesBundle>('/api/market', { signal, timeoutMs: 30000 });
}

export interface MacroData {
  rates: SeriesBundle;
  macro: SeriesBundle;
}

export function fetchMacro(signal?: AbortSignal) {
  return fetchJson<MacroData>('/api/macro', { signal, timeoutMs: 30000 });
}
