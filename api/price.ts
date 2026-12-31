import { fetchTiingoPrices, fetchJquantsPrices } from './_lib/equity.js';

/** GET /api/price?ticker=NVDA（米国株Tiingo） / ?code=7203（日本株J-Quants、無料枠は12週遅延） */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const ticker = params.get('ticker');
  const code = params.get('code');
  try {
    if (ticker) {
      const prices = await fetchTiingoPrices(fetch, ticker.toUpperCase());
      return Response.json(
        { success: true, data: { symbol: ticker.toUpperCase(), prices, note: 'Tiingo日足終値（個人利用の無料枠）' }, source: 'Tiingo', updatedAt: new Date().toISOString(), error: null },
        { headers: { 'cache-control': 's-maxage=3600, stale-while-revalidate=86400' } },
      );
    }
    if (code) {
      const prices = await fetchJquantsPrices(fetch, code);
      return Response.json(
        { success: true, data: { symbol: code, prices, note: 'J-Quants日足終値（無料プランは直近12週間を除く）' }, source: 'J-Quants', updatedAt: new Date().toISOString(), error: null },
        { headers: { 'cache-control': 's-maxage=86400, stale-while-revalidate=604800' } },
      );
    }
    throw new Error('ticker または code を指定してください');
  } catch (err) {
    return Response.json(
      { success: false, data: null, source: ticker ? 'Tiingo' : 'J-Quants', updatedAt: new Date().toISOString(), error: err instanceof Error ? err.message : String(err) },
      { status: 200 },
    );
  }
}
