import { fetchJson } from './apiClient';

export interface CalendarEvent {
  date: string;
  name: string;
  importance: 'high' | 'medium';
  source: string;
  jstNote: string;
}

export interface EventsData {
  events: CalendarEvent[];
  failures: { symbol: string; error: string }[];
  coverageNote: string | null;
}

export function fetchEvents(signal?: AbortSignal) {
  return fetchJson<EventsData>('/api/events', { signal, timeoutMs: 30000 });
}

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  category: string;
  importance: 'high' | 'medium' | 'low';
  matchedKeywords: string[];
}

export interface NewsData {
  items: NewsItem[];
  failures: { symbol: string; error: string }[];
}

export function fetchNews(signal?: AbortSignal) {
  return fetchJson<NewsData>('/api/news', { signal, timeoutMs: 30000 });
}

export interface SourceStatusRow {
  group: string;
  label: string;
  source: string;
  latestDate: string | null;
  ok: boolean;
  error: string | null;
  quality: string;
  qualityReason: string;
}
export interface StatusData { rows: SourceStatusRow[] }
export function fetchStatus(signal?: AbortSignal) {
  return fetchJson<StatusData>('/api/status', { signal, timeoutMs: 60000 });
}
