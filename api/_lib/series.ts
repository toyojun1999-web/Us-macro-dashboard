/**
 * Phase 2: FRED / Frankfurter 取得と変換。
 * 系列IDは既存Apps Script監査（docs/apps-script-audit.md）で確定したもの。
 * 取得失敗時は架空の値を返さず、系列ごとのエラーとして返す。
 */

export interface Point {
  date: string; // yyyy-MM-dd（観測日）
  value: number;
}

export interface SeriesData {
  symbol: string;
  label: string;
  unit: string;
  source: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  points: Point[];
  /** 変換方法などの注記（例: 前年比、月次繰り越し） */
  note?: string;
}

export interface SeriesFailure {
  symbol: string;
  error: string;
}

export interface SeriesBundle {
  series: SeriesData[];
  failures: SeriesFailure[];
}

type FetchImpl = typeof fetch;

const FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations';

/** FRED observations のJSONを Point[] に変換する。欠損値 '.' は除外。 */
export function parseFredObservations(json: unknown): Point[] {
  if (typeof json !== 'object' || json === null) return [];
  const obs = (json as { observations?: unknown }).observations;
  if (!Array.isArray(obs)) return [];
  const points: Point[] = [];
  for (const item of obs) {
    if (typeof item !== 'object' || item === null) continue;
    const { date, value } = item as { date?: unknown; value?: unknown };
    if (typeof date !== 'string' || typeof value !== 'string') continue;
    if (value === '.' || value.trim() === '') continue;
    const num = Number(value);
    if (!Number.isNaN(num)) points.push({ date, value: num });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/** Frankfurter の期間レスポンスを Point[] に変換する。 */
export function parseFrankfurterRange(json: unknown, symbol: string): Point[] {
  if (typeof json !== 'object' || json === null) return [];
  const rates = (json as { rates?: unknown }).rates;
  if (typeof rates !== 'object' || rates === null) return [];
  const points: Point[] = [];
  for (const [date, dayRates] of Object.entries(rates as Record<string, unknown>)) {
    if (typeof dayRates !== 'object' || dayRates === null) continue;
    const v = (dayRates as Record<string, unknown>)[symbol];
    if (typeof v === 'number' && !Number.isNaN(v)) points.push({ date, value: v });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

function shiftMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const total = (y! * 12 + (m! - 1)) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** 前年比（%）。位置ではなく日付で12か月前を引く（欠損月があってもずれない）。 */
export function calcYoY(points: Point[]): Point[] {
  const byDate = new Map(points.map((p) => [p.date, p.value]));
  const out: Point[] = [];
  for (const p of points) {
    const prev = byDate.get(shiftMonths(p.date, -12));
    if (prev !== undefined && prev !== 0) {
      out.push({ date: p.date, value: ((p.value - prev) / prev) * 100 });
    }
  }
  return out;
}

/** 前月差。日付で1か月前を引く。 */
export function calcMoMDiff(points: Point[]): Point[] {
  const byDate = new Map(points.map((p) => [p.date, p.value]));
  const out: Point[] = [];
  for (const p of points) {
    const prev = byDate.get(shiftMonths(p.date, -1));
    if (prev !== undefined) out.push({ date: p.date, value: p.value - prev });
  }
  return out;
}

/** 移動平均（週次ICSAの4週平均など）。 */
export function calcRollingAvg(points: Point[], windowSize: number): Point[] {
  const out: Point[] = [];
  for (let i = windowSize - 1; i < points.length; i++) {
    let sum = 0;
    for (let k = 0; k < windowSize; k++) sum += points[i - k]!.value;
    out.push({ date: points[i]!.date, value: sum / windowSize });
  }
  return out;
}

/** targetDate 以前で最も新しい値（月次系列の日次への繰り越し等）。 */
export function valueOnOrBefore(points: Point[], targetDate: string): Point | null {
  let found: Point | null = null;
  for (const p of points) {
    if (p.date > targetDate) break;
    found = p;
  }
  return found;
}

/**
 * 日米金利差: 米国10年（日次）− 日本10年（月次、直近月を繰り越し）。
 * 旧Apps Scriptは同日付同士で引いていたため月1回しか入らなかった。
 * ここでは繰り越しを明示したうえで日次系列にする。
 */
export function calcSpread(usDaily: Point[], jpMonthly: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of usDaily) {
    const jp = valueOnOrBefore(jpMonthly, p.date);
    if (jp) out.push({ date: p.date, value: p.value - jp.value });
  }
  return out;
}

async function fetchFred(
  fetchImpl: FetchImpl,
  apiKey: string,
  seriesId: string,
  startDate: string,
  units?: string,
): Promise<Point[]> {
  const params = new URLSearchParams({
    series_id: seriesId,
    observation_start: startDate,
    api_key: apiKey,
    file_type: 'json',
  });
  if (units) params.set('units', units);
  const res = await fetchImpl(`${FRED_BASE}?${params.toString()}`);
  if (!res.ok) throw new Error(`FRED ${seriesId}: HTTP ${res.status}`);
  return parseFredObservations(await res.json());
}

interface FredDef {
  symbol: string;
  label: string;
  unit: string;
  frequency: SeriesData['frequency'];
  startDate: string;
  units?: string;
  transform?: (points: Point[]) => Point[];
  note?: string;
  /** 表示開始日（変換後に絞る） */
  minDate?: string;
}

async function buildFromDefs(
  fetchImpl: FetchImpl,
  apiKey: string,
  defs: FredDef[],
): Promise<SeriesBundle> {
  const series: SeriesData[] = [];
  const failures: SeriesFailure[] = [];
  await Promise.all(
    defs.map(async (def) => {
      try {
        let points = await fetchFred(fetchImpl, apiKey, def.symbol, def.startDate, def.units);
        if (def.transform) points = def.transform(points);
        if (def.minDate) points = points.filter((p) => p.date >= def.minDate!);
        if (points.length === 0) throw new Error('データが空です');
        series.push({
          symbol: def.symbol,
          label: def.label,
          unit: def.unit,
          source: 'FRED',
          frequency: def.frequency,
          points,
          note: def.note,
        });
      } catch (err) {
        failures.push({
          symbol: def.symbol,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }),
  );
  // 定義順に並べ直す
  const order = new Map(defs.map((d, i) => [d.symbol, i]));
  series.sort((a, b) => (order.get(a.symbol) ?? 0) - (order.get(b.symbol) ?? 0));
  return { series, failures };
}

const DAILY_START = '2024-01-01';
const MACRO_FETCH_START = '2023-01-01';
const MACRO_MIN_DATE = '2024-01-01';

/** Market Overview 用: ドル円・ドル広範指数・S&P500・VIX・HY・日米金利差 */
export async function buildMarketData(
  fetchImpl: FetchImpl,
  apiKey: string,
  today: string,
): Promise<SeriesBundle> {
  const bundle = await buildFromDefs(fetchImpl, apiKey, [
    { symbol: 'DTWEXBGS', label: '米ドル広範指数', unit: '', frequency: 'daily', startDate: DAILY_START, note: 'ICE DXYとは別指数' },
    { symbol: 'SP500', label: 'S&P500', unit: '', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'VIXCLS', label: 'VIX', unit: '', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'BAMLH0A0HYM2', label: 'HYスプレッド', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'DGS10', label: '米10年債', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'IRLTLT01JPM156N', label: '日本10年債', unit: '%', frequency: 'monthly', startDate: DAILY_START, note: 'OECD月次' },
  ]);

  // 日米金利差（日本10年は月次を繰り越し、注記で明示）
  const us10 = bundle.series.find((s) => s.symbol === 'DGS10');
  const jp10 = bundle.series.find((s) => s.symbol === 'IRLTLT01JPM156N');
  if (us10 && jp10) {
    bundle.series.push({
      symbol: 'JPUS10Y_SPREAD',
      label: '日米金利差(10年)',
      unit: '%',
      source: 'FRED（DGS10 − IRLTLT01JPM156N）',
      frequency: 'daily',
      points: calcSpread(us10.points, jp10.points),
      note: '日本10年は月次値の繰り越し',
    });
  }

  // ドル円（Frankfurter / ECB参照レート、日次）
  try {
    const url = `https://api.frankfurter.dev/v1/${DAILY_START}..${today}?base=USD&symbols=JPY`;
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Frankfurter: HTTP ${res.status}`);
    const points = parseFrankfurterRange(await res.json(), 'JPY');
    if (points.length === 0) throw new Error('データが空です');
    bundle.series.unshift({
      symbol: 'USDJPY',
      label: 'ドル円',
      unit: '円',
      source: 'Frankfurter（ECB参照レート）',
      frequency: 'daily',
      points,
      note: '日次参照レート（リアルタイムではない）',
    });
  } catch (err) {
    bundle.failures.push({
      symbol: 'USDJPY',
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return bundle;
}

/** Macro & Rates 用: 金利日次＋マクロ月次 */
export async function buildMacroData(
  fetchImpl: FetchImpl,
  apiKey: string,
): Promise<{ rates: SeriesBundle; macro: SeriesBundle }> {
  const rates = await buildFromDefs(fetchImpl, apiKey, [
    { symbol: 'DGS3MO', label: '米3ヶ月債', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'DGS2', label: '米2年債', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'DGS10', label: '米10年債', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'DFF', label: 'FF実効金利', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'T10Y3M', label: '長短金利差(10年-3M)', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'DFII10', label: '実質金利(10年)', unit: '%', frequency: 'daily', startDate: DAILY_START },
    { symbol: 'T10YIE', label: '期待インフレ率(10年)', unit: '%', frequency: 'daily', startDate: DAILY_START },
  ]);
  const macro = await buildFromDefs(fetchImpl, apiKey, [
    { symbol: 'CPIAUCSL', label: 'CPI前年比', unit: '%', frequency: 'monthly', startDate: MACRO_FETCH_START, transform: calcYoY, minDate: MACRO_MIN_DATE },
    { symbol: 'CPILFESL', label: 'コアCPI前年比', unit: '%', frequency: 'monthly', startDate: MACRO_FETCH_START, transform: calcYoY, minDate: MACRO_MIN_DATE },
    { symbol: 'PCEPI', label: 'PCE前年比', unit: '%', frequency: 'monthly', startDate: MACRO_FETCH_START, transform: calcYoY, minDate: MACRO_MIN_DATE },
    { symbol: 'PCEPILFE', label: 'コアPCE前年比', unit: '%', frequency: 'monthly', startDate: MACRO_FETCH_START, transform: calcYoY, minDate: MACRO_MIN_DATE },
    { symbol: 'PAYEMS', label: 'NFP前月差', unit: '千人', frequency: 'monthly', startDate: MACRO_FETCH_START, transform: calcMoMDiff, minDate: MACRO_MIN_DATE },
    { symbol: 'UNRATE', label: '失業率', unit: '%', frequency: 'monthly', startDate: MACRO_MIN_DATE },
    { symbol: 'A191RL1Q225SBEA', label: '実質GDP成長率', unit: '%', frequency: 'quarterly', startDate: MACRO_MIN_DATE, note: '前期比年率' },
    { symbol: 'ICSA', label: '新規失業保険申請(4週平均)', unit: '件', frequency: 'weekly', startDate: MACRO_FETCH_START, transform: (p) => calcRollingAvg(p, 4), minDate: MACRO_MIN_DATE },
    { symbol: 'CES0500000003', label: '平均時給前年比', unit: '%', frequency: 'monthly', startDate: MACRO_MIN_DATE, units: 'pc1' },
  ]);
  return { rates, macro };
}

/** 共通エンベロープで返す。FREDキー未設定・全系列失敗は success=false。 */
export function envelopeResponse(
  bundle: SeriesBundle,
  source: string,
): Response {
  const ok = bundle.series.length > 0;
  return Response.json(
    {
      success: ok,
      data: ok ? bundle : null,
      source,
      updatedAt: new Date().toISOString(),
      error: ok
        ? null
        : `全系列の取得に失敗しました: ${bundle.failures.map((f) => `${f.symbol}(${f.error})`).join(', ')}`,
    },
    {
      status: ok ? 200 : 502,
      headers: { 'cache-control': 's-maxage=3600, stale-while-revalidate=86400' },
    },
  );
}

export function missingKeyResponse(): Response {
  return Response.json(
    {
      success: false,
      data: null,
      source: 'FRED',
      updatedAt: new Date().toISOString(),
      error: 'FRED_API_KEY がサーバー環境変数に設定されていません',
    },
    { status: 500 },
  );
}
