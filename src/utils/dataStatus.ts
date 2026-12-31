import type { Frequency } from '../types/market';

export type Freshness = 'fresh' | 'stale' | 'unknown';

/**
 * 頻度ごとの「古い」と判定するまでの上限（ミリ秒）。
 * 月次・四半期は観測日が対象期間の初日であるため、最新発表値でも
 * 観測日から2か月程度経過しうる。その分を織り込んだ上限にする。
 */
const STALE_AFTER_MS: Record<Frequency, number> = {
  intraday: 60 * 60 * 1000,
  daily: 4 * 24 * 60 * 60 * 1000,
  weekly: 10 * 24 * 60 * 60 * 1000,
  monthly: 75 * 24 * 60 * 60 * 1000,
  quarterly: 150 * 24 * 60 * 60 * 1000,
};

/**
 * 観測日時と頻度から鮮度を判定する。
 * 古いデータを最新として扱わないための表示判定に使う。
 */
export function freshnessOf(timestampIso: string, frequency: Frequency, now: Date = new Date()): Freshness {
  const t = new Date(timestampIso).getTime();
  if (Number.isNaN(t)) return 'unknown';
  return now.getTime() - t <= STALE_AFTER_MS[frequency] ? 'fresh' : 'stale';
}
