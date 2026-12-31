/**
 * 改善案D / Phase 3: 市場データ拡張。
 * - NASDAQ100: FRED NASDAQ100（日次）
 * - EURUSD/GBPUSD: Frankfurter（ECB参照レートを反転）
 * - BTC: Coinbase公開APIの日足（キー不要）
 * - GOLD: ポーランド中央銀行（NBP）の金価格 PLN/g をドル換算した参考値。
 *   現物スポットやLBMA価格ではないことを明示する（無料の日次ドル建て公式系列がないため）
 * - 日本イールドカーブ: 財務省CSVの全年限
 * 日経平均・TOPIXは無料取得元の利用条件を検証できていないため未実装。
 */
import {
  parseFrankfurterRange,
  parseMofJgbCsv,
  valueOnOrBefore,
  type Point,
  type SeriesBundle,
  type SeriesData,
} from './series.js';

type FetchImpl = typeof fetch;
const START = '2024-01-01';

export function invertPoints(points: Point[]): Point[] {
  return points.filter((p) => p.value !== 0).map((p) => ({ date: p.date, value: 1 / p.value }));
}

/** Coinbase candles: [time, low, high, open, close, volume][] */
export function parseCoinbaseCandles(json: unknown): Point[] {
  if (!Array.isArray(json)) return [];
  const points: Point[] = [];
  for (const row of json) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const [time, , , , close] = row as number[];
    if (typeof time !== 'number' || typeof close !== 'number') continue;
    points.push({ date: new Date(time * 1000).toISOString().slice(0, 10), value: close });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/** NBP金価格（PLN/g）とUSDPLNからドル/トロイオンス換算 */
export function convertGold(
  goldPlnPerGram: Point[],
  usdPln: Point[],
): Point[] {
  const out: Point[] = [];
  for (const g of goldPlnPerGram) {
    const fx = valueOnOrBefore(usdPln, g.date);
    if (fx && fx.value !== 0) {
      out.push({ date: g.date, value: (g.value / fx.value) * 31.1035 });
    }
  }
  return out;
}

export function parseNbpGold(json: unknown): Point[] {
  if (!Array.isArray(json)) return [];
  const points: Point[] = [];
  for (const row of json) {
    const { data, cena } = row as { data?: unknown; cena?: unknown };
    if (typeof data === 'string' && typeof cena === 'number') {
      points.push({ date: data, value: cena });
    }
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export interface YieldCurve {
  date: string;
  tenors: { years: number; value: number }[];
  previousDate: string;
  previous: { years: number; value: number }[];
}

export function buildYieldCurve(csvText: string): YieldCurve | null {
  const tenors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 40];
  const byTenor = tenors.map((t) => parseMofJgbCsv(csvText, t));
  const dates = Array.from(new Set(byTenor.flatMap((pts) => pts.map((p) => p.date)))).sort();
  if (dates.length === 0) return null;
  const latest = dates[dates.length - 1]!;
  const prevTarget = dates.filter((d) => d <= shiftDays(latest, -28)).pop() ?? dates[0]!;
  const at = (date: string) =>
    tenors
      .map((years, i) => {
        const p = valueOnOrBefore(byTenor[i]!, date);
        return p ? { years, value: p.value } : null;
      })
      .filter((x): x is { years: number; value: number } => x !== null);
  return { date: latest, tenors: at(latest), previousDate: prevTarget, previous: at(prevTarget) };
}

function shiftDays(date: string, days: number): string {
  const dt = new Date(`${date}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

async function fetchFrankfurter(
  fetchImpl: FetchImpl,
  symbol: string,
  today: string,
): Promise<Point[]> {
  const res = await fetchImpl(
    `https://api.frankfurter.dev/v1/${START}..${today}?base=USD&symbols=${symbol}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!res.ok) throw new Error(`Frankfurter ${symbol}: HTTP ${res.status}`);
  return parseFrankfurterRange(await res.json(), symbol);
}

export async function buildAssets(
  fetchImpl: FetchImpl,
  apiKey: string,
  today: string,
): Promise<{ bundle: SeriesBundle; curve: YieldCurve | null }> {
  const series: SeriesData[] = [];
  const failures: { symbol: string; error: string }[] = [];
  let curve: YieldCurve | null = null;

  const fredTask = (seriesId: string, label: string, note?: string) =>
    (async () => {
      try {
        const params = new URLSearchParams({
          series_id: seriesId,
          observation_start: START,
          api_key: apiKey,
          file_type: 'json',
        });
        const res = await fetchImpl(
          `https://api.stlouisfed.org/fred/series/observations?${params.toString()}`,
          { signal: AbortSignal.timeout(10000) },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { parseFredObservations } = await import('./series.js');
        const points = parseFredObservations(await res.json());
        if (points.length === 0) throw new Error('データが空です');
        series.push({
          symbol: seriesId, label, unit: '', source: 'FRED',
          frequency: 'daily', points, note,
        });
      } catch (err) {
        failures.push({ symbol: seriesId, error: err instanceof Error ? err.message : String(err) });
      }
    })();

  const tasks: Promise<void>[] = [
    fredTask('NASDAQ100', 'NASDAQ100'),
    fredTask('NIKKEI225', '日経平均株価', '日次終値（FRED経由、数日遅れる場合あり）'),
    (async () => {
      try {
        const [eur, gbp] = await Promise.all([
          fetchFrankfurter(fetchImpl, 'EUR', today),
          fetchFrankfurter(fetchImpl, 'GBP', today),
        ]);
        series.push({
          symbol: 'EURUSD', label: 'EUR/USD', unit: '', source: 'Frankfurter（ECB参照レート）',
          frequency: 'daily', points: invertPoints(eur), note: '日次参照レート（リアルタイムではない）',
        });
        series.push({
          symbol: 'GBPUSD', label: 'GBP/USD', unit: '', source: 'Frankfurter（ECB参照レート）',
          frequency: 'daily', points: invertPoints(gbp), note: '日次参照レート（リアルタイムではない）',
        });
      } catch (err) {
        failures.push({ symbol: 'EURUSD/GBPUSD', error: err instanceof Error ? err.message : String(err) });
      }
    })(),
    (async () => {
      try {
        // Coinbaseは1回300本まで。直近約300日分を取得する
        const start = new Date(Date.now() - 299 * 86400000).toISOString();
        const res = await fetchImpl(
          `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400&start=${start}`,
          { signal: AbortSignal.timeout(10000) },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const points = parseCoinbaseCandles(await res.json());
        if (points.length === 0) throw new Error('データが空です');
        series.push({
          symbol: 'BTCUSD', label: 'BTC/USD', unit: 'USD', source: 'Coinbase',
          frequency: 'daily', points, note: '日足終値（直近約300日）',
        });
      } catch (err) {
        failures.push({ symbol: 'BTCUSD', error: err instanceof Error ? err.message : String(err) });
      }
    })(),
    (async () => {
      try {
        // NBP APIは1回93日まで。期間を分割して取得する
        const chunks: [string, string][] = [];
        for (let d = START; d <= today; d = shiftDays(d, 93)) {
          chunks.push([d, shiftDays(d, 92) > today ? today : shiftDays(d, 92)]);
        }
        const [goldChunks, pln] = await Promise.all([
          Promise.all(
            chunks.map(async ([from, to]) => {
              const res = await fetchImpl(
                `https://api.nbp.pl/api/cenyzlota/${from}/${to}/?format=json`,
                { signal: AbortSignal.timeout(10000) },
              );
              if (!res.ok) throw new Error(`NBP: HTTP ${res.status}`);
              return parseNbpGold(await res.json());
            }),
          ),
          fetchFrankfurter(fetchImpl, 'PLN', today),
        ]);
        const points = convertGold(goldChunks.flat(), pln);
        if (points.length === 0) throw new Error('データが空です');
        series.push({
          symbol: 'GOLD', label: 'GOLD（参考換算）', unit: 'USD/oz',
          source: 'ポーランド中央銀行 金価格をドル換算',
          frequency: 'daily', points,
          note: 'PLN/gをECB参照レートで換算した参考値。現物スポット・LBMA価格ではない',
        });
      } catch (err) {
        failures.push({ symbol: 'GOLD', error: err instanceof Error ? err.message : String(err) });
      }
    })(),
    (async () => {
      try {
        const res = await fetchImpl(
          'https://www.mof.go.jp/jgbs/reference/interest_rate/data/jgbcm_all.csv',
          { signal: AbortSignal.timeout(15000) },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        let text: string;
        try {
          text = new TextDecoder('shift_jis').decode(buf);
        } catch {
          text = new TextDecoder('utf-8').decode(buf);
        }
        curve = buildYieldCurve(text);
        if (!curve) throw new Error('データが空です');
      } catch (err) {
        failures.push({ symbol: 'JGB_CURVE', error: err instanceof Error ? err.message : String(err) });
      }
    })(),
    (async () => {
      // EIA公式API（無料キー）: WTI/Brentスポット価格。キー未設定時は欠損として明示
      const eiaKey = process.env.EIA_API_KEY;
      if (!eiaKey) {
        failures.push({ symbol: 'WTI/BRENT', error: 'EIA_API_KEY未設定' });
        return;
      }
      try {
        for (const [symbol, label, facet] of [['WTI', 'WTI原油', 'RWTC'], ['BRENT', 'Brent原油', 'RBRTE']] as const) {
          const params = new URLSearchParams({
            api_key: eiaKey, frequency: 'daily', 'data[0]': 'value',
            'facets[series][]': facet, 'sort[0][column]': 'period', 'sort[0][direction]': 'asc',
            start: START, length: '5000',
          });
          const res = await fetchImpl(`https://api.eia.gov/v2/petroleum/pri/spt/data/?${params.toString()}`, {
            signal: AbortSignal.timeout(15000),
          });
          if (!res.ok) throw new Error(`EIA ${symbol}: HTTP ${res.status}`);
          const json = (await res.json()) as { response?: { data?: { period: string; value: number | string }[] } };
          const points = (json.response?.data ?? [])
            .map((r) => ({ date: r.period, value: Number(r.value) }))
            .filter((pt) => pt.date && Number.isFinite(pt.value));
          if (points.length === 0) throw new Error(`EIA ${symbol}: データが空です`);
          series.push({
            symbol, label, unit: 'USD/bbl', source: 'EIA Open Data',
            frequency: 'daily', points, note: 'スポット価格（日次、公表ラグあり）',
          });
        }
      } catch (err) {
        failures.push({ symbol: 'WTI/BRENT', error: err instanceof Error ? err.message : String(err) });
      }
    })(),
  ];
  await Promise.all(tasks);
  const order = ['GOLD', 'NASDAQ100', 'NIKKEI225', 'BTCUSD', 'EURUSD', 'GBPUSD', 'WTI', 'BRENT'];
  series.sort((a, b) => order.indexOf(a.symbol) - order.indexOf(b.symbol));
  return { bundle: { series, failures }, curve };
}
