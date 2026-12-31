export type Frequency = 'intraday' | 'daily' | 'weekly' | 'monthly' | 'quarterly';
export type DelayStatus = 'realtime' | 'delayed' | 'end_of_day' | 'unknown';
export type QualityStatus = 'verified' | 'estimated' | 'stale' | 'missing';

/** 全データソース共通の統一形式（仕様書 4-1）。 */
export interface DataPoint {
  symbol: string;
  value: number | null;
  currency?: string;
  unit: string;
  source: string;
  /** 観測対象日時（ISO 8601, UTC）。月次データでは対象期間の基準日。 */
  timestamp: string;
  /** 取得日時（ISO 8601, UTC）。 */
  fetchedAt: string;
  frequency: Frequency;
  delayStatus: DelayStatus;
  qualityStatus: QualityStatus;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  source: string;
  updatedAt: string;
  error: string | null;
}
