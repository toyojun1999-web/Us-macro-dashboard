import { buildAssets } from './_lib/assets.js';
import { missingKeyResponse } from './_lib/series.js';

/** GET /api/assets — GOLD参考換算・NASDAQ100・BTC・EURUSD/GBPUSD・日本イールドカーブ */
export async function GET(): Promise<Response> {
  const apiKey = process.env.FRED_API_KEY?.trim();
  if (!apiKey) return missingKeyResponse();
  const today = new Date().toISOString().slice(0, 10);
  const { bundle, curve } = await buildAssets(fetch, apiKey, today);
  const ok = bundle.series.length > 0;
  return Response.json(
    {
      success: ok,
      data: ok ? { ...bundle, curve } : null,
      source: 'FRED / Frankfurter / Coinbase / NBP / 財務省',
      updatedAt: new Date().toISOString(),
      error: ok ? null : '全系列の取得に失敗しました',
    },
    {
      status: ok ? 200 : 502,
      headers: { 'cache-control': 's-maxage=3600, stale-while-revalidate=86400' },
    },
  );
}
