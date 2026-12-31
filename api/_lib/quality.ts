import type { SeriesData } from './series.js';

/** データ品質分類（最終開発目標 §3） */
export type QualityStatus = 'VERIFIED' | 'VALID' | 'DELAYED' | 'STALE' | 'SUSPECT' | 'MISSING' | 'UNVERIFIED';

export interface QualityResult {
  status: QualityStatus;
  reason: string;
  ageDays: number | null;
}

// 頻度ごとの鮮度閾値（日）: [DELAYED開始, STALE開始]
const FRESHNESS: Record<string, [number, number]> = {
  daily: [4, 10],
  weekly: [10, 21],
  // 月次・四半期は観測日が期間開始日のため、公表ラグ込みで長めに取る
  monthly: [65, 95],
  quarterly: [200, 280],
};

export function classifyQuality(series: SeriesData, todayIso: string): QualityResult {
  const points = series.points;
  if (points.length === 0) return { status: 'MISSING', reason: 'データなし', ageDays: null };
  const last = points[points.length - 1]!;
  const ageDays = Math.floor((Date.parse(todayIso) - Date.parse(last.date)) / 86400000);
  const [delayedAt, staleAt] = FRESHNESS[series.frequency] ?? [4, 10];
  if (ageDays >= staleAt) return { status: 'STALE', reason: `最終観測から${ageDays}日経過`, ageDays };
  // 異常値判定: 直近変化が過去60変化の標準偏差の6倍超（水準系列のみ、%系列はbp換算せず絶対変化）
  if (points.length >= 30) {
    const changes: number[] = [];
    for (let i = Math.max(1, points.length - 61); i < points.length - 1; i++) {
      changes.push(points[i]!.value - points[i - 1]!.value);
    }
    const mean = changes.reduce((a, b) => a + b, 0) / changes.length;
    const sd = Math.sqrt(changes.reduce((a, b) => a + (b - mean) ** 2, 0) / changes.length);
    const lastChange = last.value - points[points.length - 2]!.value;
    if (sd > 0 && Math.abs(lastChange - mean) > 6 * sd) {
      return { status: 'SUSPECT', reason: `直近変化が過去60変化の6σ超（${lastChange.toFixed(3)} vs σ=${sd.toFixed(3)}）`, ageDays };
    }
  }
  if (ageDays >= delayedAt) return { status: 'DELAYED', reason: `最終観測から${ageDays}日経過`, ageDays };
  return { status: 'VALID', reason: '鮮度・異常値チェック通過', ageDays };
}

/** 独立取得元との照合: ±7日以内で最も近い日の相対乖離（照合先の公表ラグを許容し日付を明示） */
export function crossCheck(a: SeriesData, b: SeriesData, tolerancePct = 1): QualityResult {
  const lastA = a.points[a.points.length - 1];
  if (!lastA || b.points.length === 0) return { status: 'UNVERIFIED', reason: '照合先データなし', ageDays: null };
  let best: { date: string; value: number } | null = null;
  for (const p of b.points) {
    if (Math.abs(Date.parse(p.date) - Date.parse(lastA.date)) <= 7 * 86400000) best = p;
  }
  if (!best) return { status: 'UNVERIFIED', reason: '照合可能な同日期間なし', ageDays: null };
  const diffPct = Math.abs(lastA.value - best.value) / Math.abs(best.value) * 100;
  if (diffPct > tolerancePct) {
    return { status: 'SUSPECT', reason: `照合先（${best.date}）と${diffPct.toFixed(2)}%乖離`, ageDays: null };
  }
  return { status: 'VERIFIED', reason: `照合先（${best.date}）との乖離${diffPct.toFixed(2)}%以内`, ageDays: null };
}
