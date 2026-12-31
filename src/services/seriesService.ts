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

export interface AssetsData extends SeriesBundle {
  curve: {
    date: string;
    tenors: { years: number; value: number }[];
    previousDate: string;
    previous: { years: number; value: number }[];
  } | null;
}

export function fetchAssets(signal?: AbortSignal) {
  return fetchJson<AssetsData>('/api/assets', { signal, timeoutMs: 30000 });
}

export interface AnalysisData {
  regime: string;
  regimeBasis: string[];
  facts: string[];
  inferences: string[];
  unknowns: string[];
  alerts: { level: 'high' | 'medium'; text: string }[];
  scenarios: { name: string; condition: string; implication: string; invalidation: string }[];
}

export function fetchAnalysis(signal?: AbortSignal) {
  return fetchJson<AnalysisData>('/api/analysis', { signal, timeoutMs: 30000 });
}

export interface EquityData {
  ticker: string;
  name: string;
  cik: string;
  metrics: { label: string; value: number; unit: string; periodEnd: string; form: string }[];
}

export function fetchEquity(ticker: string, signal?: AbortSignal) {
  return fetchJson<EquityData>(`/api/equity?ticker=${encodeURIComponent(ticker)}`, {
    signal,
    timeoutMs: 30000,
  });
}
