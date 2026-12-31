/**
 * GET /api/health
 * レスポンスは全API共通エンベロープ（success/data/source/updatedAt/error）。
 */
export function GET(): Response {
  return Response.json({
    success: true,
    data: { status: 'ok', service: 'us-macro-dashboard', version: '0.1.0' },
    source: 'Vercel Functions',
    updatedAt: new Date().toISOString(),
    error: null,
  });
}
