import { buildEquity } from './_lib/equity.js';

/** GET /api/equity?ticker=NVDA — SEC EDGAR財務（株価は含まない） */
export async function GET(request: Request): Promise<Response> {
  const ticker = new URL(request.url).searchParams.get('ticker') ?? '';
  try {
    const data = await buildEquity(fetch, ticker);
    return Response.json(
      {
        success: true,
        data,
        source: 'SEC EDGAR',
        updatedAt: new Date().toISOString(),
        error: null,
      },
      { headers: { 'cache-control': 's-maxage=86400, stale-while-revalidate=604800' } },
    );
  } catch (err) {
    return Response.json(
      {
        success: false,
        data: null,
        source: 'SEC EDGAR',
        updatedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 200 }, // エラー内容をUIに表示するため本文を返す
    );
  }
}
