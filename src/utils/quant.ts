/**
 * 改善案F / Phase 4: 定量計算（終値系列ベース）。
 * 相関は因果ではない。VaR/CVaRは過去リターンの経験分布によるヒストリカル法。
 */
import type { SeriesPoint } from '../types/series';

export function sma(points: SeriesPoint[], n: number): number | null {
  if (points.length < n) return null;
  const slice = points.slice(-n);
  return slice.reduce((a, p) => a + p.value, 0) / n;
}

export function emaSeries(values: number[], n: number): number[] {
  const k = 2 / (n + 1);
  const out: number[] = [];
  let prev = values[0] ?? 0;
  values.forEach((v, i) => {
    prev = i === 0 ? v : v * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}

export function rsi(points: SeriesPoint[], n = 14): number | null {
  if (points.length <= n) return null;
  let gain = 0;
  let loss = 0;
  for (let i = points.length - n; i < points.length; i++) {
    const diff = points[i]!.value - points[i - 1]!.value;
    if (diff > 0) gain += diff;
    else loss -= diff;
  }
  if (loss === 0) return 100;
  const rs = gain / loss;
  return 100 - 100 / (1 + rs);
}

export function macd(points: SeriesPoint[]): { macd: number; signal: number } | null {
  if (points.length < 35) return null;
  const values = points.map((p) => p.value);
  const fast = emaSeries(values, 12);
  const slow = emaSeries(values, 26);
  const macdLine = values.map((_, i) => fast[i]! - slow[i]!);
  const signalLine = emaSeries(macdLine, 9);
  return {
    macd: macdLine[macdLine.length - 1]!,
    signal: signalLine[signalLine.length - 1]!,
  };
}

export function dailyReturns(points: SeriesPoint[]): { date: string; value: number }[] {
  const out: { date: string; value: number }[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!.value;
    if (prev !== 0) out.push({ date: points[i]!.date, value: points[i]!.value / prev - 1 });
  }
  return out;
}

/** 年率ボラティリティ（日次リターンの標準偏差×√252） */
export function annualizedVol(points: SeriesPoint[]): number | null {
  const r = dailyReturns(points).map((x) => x.value);
  if (r.length < 20) return null;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const variance = r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252);
}

export function maxDrawdown(points: SeriesPoint[]): number | null {
  if (points.length < 2) return null;
  let peak = points[0]!.value;
  let worst = 0;
  for (const p of points) {
    peak = Math.max(peak, p.value);
    if (peak !== 0) worst = Math.min(worst, p.value / peak - 1);
  }
  return worst;
}

/** ヒストリカルVaR/CVaR（日次、損失を正の数で返す） */
export function historicalVarCvar(
  points: SeriesPoint[],
  confidence = 0.95,
): { var: number; cvar: number } | null {
  const r = dailyReturns(points)
    .map((x) => x.value)
    .sort((a, b) => a - b);
  if (r.length < 50) return null;
  const idx = Math.floor((1 - confidence) * r.length);
  const threshold = r[idx]!;
  const tail = r.slice(0, idx + 1);
  const cvar = tail.reduce((a, b) => a + b, 0) / tail.length;
  return { var: -threshold, cvar: -cvar };
}

/** 日付で対応付けた日次リターンの相関係数 */
export function correlation(a: SeriesPoint[], b: SeriesPoint[]): number | null {
  const ra = new Map(dailyReturns(a).map((x) => [x.date, x.value]));
  const pairs: [number, number][] = [];
  for (const x of dailyReturns(b)) {
    const va = ra.get(x.date);
    if (va !== undefined) pairs.push([va, x.value]);
  }
  if (pairs.length < 30) return null;
  const ma = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
  const mb = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
  let cov = 0;
  let va = 0;
  let vb = 0;
  for (const [x, y] of pairs) {
    cov += (x - ma) * (y - mb);
    va += (x - ma) ** 2;
    vb += (y - mb) ** 2;
  }
  if (va === 0 || vb === 0) return null;
  return cov / Math.sqrt(va * vb);
}

/** DCF: 予測期間のFCF現在価値＋ターミナルバリュー。入力前提に強く依存する。 */
export function dcfValue(params: {
  fcf: number;
  growthRate: number;
  discountRate: number;
  terminalGrowth: number;
  years: number;
  shares: number;
}): number | null {
  const { fcf, growthRate, discountRate, terminalGrowth, years, shares } = params;
  if (shares <= 0 || discountRate <= terminalGrowth) return null;
  let pv = 0;
  let current = fcf;
  for (let t = 1; t <= years; t++) {
    current *= 1 + growthRate;
    pv += current / (1 + discountRate) ** t;
  }
  const terminal = (current * (1 + terminalGrowth)) / (discountRate - terminalGrowth);
  pv += terminal / (1 + discountRate) ** years;
  return pv / shares;
}
