import type { SeriesBundle, SeriesData } from './_lib/series.js';
import { classifyQuality, crossCheck } from './_lib/quality.js';

/**
 * GET /api/status — 各取得元の最終観測日と成否（旧手入力「更新状況」の置換）。
 * 重い再取得を避け、CDNキャッシュ済みの自API応答を集約する。
 */
export interface SourceStatus {
  group: string;
  label: string;
  source: string;
  latestDate: string | null;
  ok: boolean;
  error: string | null;
  quality: string;
  qualityReason: string;
}

function fromBundle(group: string, bundle: SeriesBundle | undefined, today: string, cross?: Map<string, SeriesData>): SourceStatus[] {
  if (!bundle) return [{ group, label: group, source: '-', latestDate: null, ok: false, error: '取得失敗', quality: 'MISSING', qualityReason: '取得失敗' }];
  const rows: SourceStatus[] = bundle.series.map((s) => {
    let q = classifyQuality(s, today);
    const partner = cross?.get(s.symbol);
    if (partner && (q.status === 'VALID' || q.status === 'DELAYED')) {
      const c = crossCheck(s, partner);
      if (c.status === 'VERIFIED' && q.status === 'VALID') q = c;
      else if (c.status === 'SUSPECT') q = c;
    }
    return {
      group,
      label: s.label,
      source: s.source,
      latestDate: s.points[s.points.length - 1]?.date ?? null,
      ok: s.points.length > 0,
      error: s.points.length ? null : 'データなし',
      quality: q.status,
      qualityReason: q.reason,
    };
  });
  for (const f of bundle.failures) {
    rows.push({ group, label: f.symbol, source: '-', latestDate: null, ok: false, error: f.error, quality: 'MISSING', qualityReason: f.error });
  }
  return rows;
}

async function fetchJson(url: string): Promise<any> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    return await res.json();
  } catch {
    return null;
  }
}

export async function GET(req: Request): Promise<Response> {
  const origin = new URL(req.url).origin;
  const [market, macro, assets, news] = await Promise.all([
    fetchJson(`${origin}/api/market`),
    fetchJson(`${origin}/api/macro`),
    fetchJson(`${origin}/api/assets`),
    fetchJson(`${origin}/api/news`),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const marketSeries: SeriesData[] = market?.data?.series ?? [];
  const usdjpy = marketSeries.find((s) => s.symbol === 'USDJPY');
  const dexjpus = marketSeries.find((s) => s.symbol === 'DEXJPUS');
  const cross = new Map<string, SeriesData>();
  if (usdjpy && dexjpus) { cross.set('USDJPY', dexjpus); cross.set('DEXJPUS', usdjpy); }
  const rows: SourceStatus[] = [
    ...fromBundle('マーケット', market?.data, today, cross),
    ...fromBundle('金利', macro?.data?.rates, today),
    ...fromBundle('マクロ', macro?.data?.macro, today),
    ...fromBundle('資産', assets?.data?.bundle ?? assets?.data, today),
  ];
  const items: { source: string; publishedAt: string }[] = news?.data?.items ?? [];
  for (const src of [...new Set(items.map((i) => i.source))]) {
    const latest = items.filter((i) => i.source === src).map((i) => i.publishedAt).sort().pop() ?? null;
    rows.push({ group: 'ニュース', label: src, source: src, latestDate: latest ? latest.slice(0, 10) : null, ok: true, error: null, quality: 'VALID', qualityReason: '公式RSS取得成功' });
  }
  for (const f of news?.data?.failures ?? []) {
    rows.push({ group: 'ニュース', label: f.symbol, source: f.symbol, latestDate: null, ok: false, error: f.error, quality: 'MISSING', qualityReason: f.error });
  }
  if (items.length === 0) {
    rows.push({ group: 'ニュース', label: 'ニュース全体', source: '-', latestDate: null, ok: false, error: news?.error ?? '取得失敗', quality: 'MISSING', qualityReason: '取得失敗' });
  }
  return Response.json(
    { success: true, data: { rows }, source: 'FRED / Frankfurter / 財務省 / Coinbase / NBP / 公式RSS / GDELT', updatedAt: new Date().toISOString(), error: null },
    { headers: { 'cache-control': 's-maxage=1800, stale-while-revalidate=86400' } },
  );
}
