import { buildNews } from './_lib/news.js';

/** GET /api/news — 公式RSS＋GDELTの見出し一覧（本文転載なし） */
export async function GET(): Promise<Response> {
  const result = await buildNews(fetch);
  const ok = result.items.length > 0;
  return Response.json(
    {
      success: ok,
      data: ok ? result : null,
      source: 'FRB / 日本銀行 / SEC / Census / BEA / GDELT',
      updatedAt: new Date().toISOString(),
      error: ok
        ? null
        : `全フィードの取得に失敗しました: ${result.failures.map((f) => `${f.symbol}(${f.error})`).join(', ')}`,
    },
    {
      status: ok ? 200 : 502,
      headers: { 'cache-control': 's-maxage=1800, stale-while-revalidate=86400' },
    },
  );
}
