export interface SeriesPoint {
  date: string;
  value: number;
}

export interface SeriesData {
  symbol: string;
  label: string;
  unit: string;
  source: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  points: SeriesPoint[];
  note?: string;
}

export interface SeriesBundle {
  series: SeriesData[];
  failures: { symbol: string; error: string }[];
}

export function findSeries(bundle: SeriesBundle | undefined, symbol: string): SeriesData | undefined {
  return bundle?.series.find((s) => s.symbol === symbol);
}

export function latestPoint(s: SeriesData): SeriesPoint | undefined {
  return s.points[s.points.length - 1];
}

/** 前回比。金利系（%）はbp、それ以外は%変化。 */
export function changeOf(s: SeriesData): { text: string; up: boolean } | null {
  if (s.points.length < 2) return null;
  const a = s.points[s.points.length - 1]!.value;
  const b = s.points[s.points.length - 2]!.value;
  const diff = a - b;
  if (s.unit === '%') {
    return { text: `${diff >= 0 ? '+' : ''}${(diff * 100).toFixed(1)}bp`, up: diff >= 0 };
  }
  if (b === 0) return null;
  return { text: `${diff >= 0 ? '+' : ''}${((diff / b) * 100).toFixed(2)}%`, up: diff >= 0 };
}
