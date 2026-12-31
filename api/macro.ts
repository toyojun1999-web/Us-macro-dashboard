import { buildMacroData, missingKeyResponse } from './_lib/series.js';

/** GET /api/macro — 米金利（日次）とマクロ指標（月次・四半期・週次） */
export async function GET(): Promise<Response> {
  const apiKey = process.env.FRED_API_KEY?.trim();
  if (!apiKey) return missingKeyResponse();
  const { rates, macro } = await buildMacroData(fetch, apiKey);
  const ok = rates.series.length + macro.series.length > 0;
  return Response.json(
    {
      success: ok,
      data: ok ? { rates, macro } : null,
      source: 'FRED',
      updatedAt: new Date().toISOString(),
      error: ok ? null : '全系列の取得に失敗しました',
    },
    {
      status: ok ? 200 : 502,
      headers: { 'cache-control': 's-maxage=3600, stale-while-revalidate=86400' },
    },
  );
}
