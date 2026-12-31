import { buildEvents } from './_lib/events.js';
import { missingKeyResponse } from './_lib/series.js';

/** GET /api/events — 今後14日間の主要イベント（FRED発表日＋FOMC/日銀公式日程） */
export async function GET(): Promise<Response> {
  const apiKey = process.env.FRED_API_KEY?.trim();
  if (!apiKey) return missingKeyResponse();
  const todayJst = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const result = await buildEvents(fetch, apiKey, todayJst);
  return Response.json(
    {
      success: true,
      data: result,
      source: 'FRED / FRB / 日本銀行',
      updatedAt: new Date().toISOString(),
      error: null,
    },
    { headers: { 'cache-control': 's-maxage=3600, stale-while-revalidate=86400' } },
  );
}
