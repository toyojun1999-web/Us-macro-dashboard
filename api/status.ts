import { buildMarketData, buildMacroData, missingKeyResponse } from './_lib/series.js';
import type { SeriesBundle } from './_lib/series.js';
import { buildAssets } from './_lib/assets.js';
import { buildNews } from './_lib/news.js';

/** GET /api/status — 各取得元の最終観測日と成否（旧手入力「更新状況」の置換） */
export interface SourceStatus {
  group: string;
  label: string;
  source: string;
  latestDate: string | null;
  ok: boolean;
  error: string | null;
}

function fromBundle(group: string, bundle: SeriesBundle): SourceStatus[] {
  const rows: SourceStatus[] = bundle.series.map((s) => ({
    group,
    label: s.label,
    source: s.source,
    latestDate: s.points[s.points.length - 1]?.date ?? null,
    ok: s.points.length > 0,
    error: s.points.length ? null : 'データなし',
  }));
  for (const f of bundle.failures) {
    rows.push({ group, label: f.symbol, source: '-', latestDate: null, ok: false, error: f.error });
  }
  return rows;
}

export async function GET(): Promise<Response> {
  const apiKey = process.env.FRED_API_KEY;
  if (!apiKey) return missingKeyResponse();
  const today = new Date().toISOString().slice(0, 10);
  const [market, macroBundles, assets, news] = await Promise.all([
    buildMarketData(fetch, apiKey, today),
    buildMacroData(fetch, apiKey),
    buildAssets(fetch, apiKey, today),
    buildNews(fetch),
  ]);
  const rows: SourceStatus[] = [
    ...fromBundle('マーケット', market),
    ...fromBundle('金利', macroBundles.rates),
    ...fromBundle('マクロ', macroBundles.macro),
    ...fromBundle('資産', assets.bundle),
  ];
  const newsSources = [...new Set(news.items.map((i) => i.source))];
  for (const src of newsSources) {
    const latest = news.items.filter((i) => i.source === src).map((i) => i.publishedAt).sort().pop() ?? null;
    rows.push({ group: 'ニュース', label: src, source: src, latestDate: latest ? latest.slice(0, 10) : null, ok: true, error: null });
  }
  for (const f of news.failures) {
    rows.push({ group: 'ニュース', label: f.symbol, source: f.symbol, latestDate: null, ok: false, error: f.error });
  }
  return Response.json(
    { success: true, data: { rows }, source: 'FRED / Frankfurter / 財務省 / Coinbase / NBP / 公式RSS / GDELT', updatedAt: new Date().toISOString(), error: null },
    { headers: { 'cache-control': 's-maxage=1800, stale-while-revalidate=86400' } },
  );
}
