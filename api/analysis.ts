import { buildAnalysis } from './_lib/analysis.js';
import { buildMacroData, buildMarketData, missingKeyResponse } from './_lib/series.js';

/** GET /api/analysis — ルールベース分析（FACT/INFERENCE/UNKNOWN、確率なし） */
export async function GET(): Promise<Response> {
  const apiKey = process.env.FRED_API_KEY?.trim();
  if (!apiKey) return missingKeyResponse();
  const today = new Date().toISOString().slice(0, 10);
  const [market, macroData] = await Promise.all([
    buildMarketData(fetch, apiKey, today),
    buildMacroData(fetch, apiKey),
  ]);
  const result = buildAnalysis(market, macroData.rates, macroData.macro);
  return Response.json(
    {
      success: true,
      data: result,
      source: 'FRED / Frankfurter / 財務省（ルールベース判定）',
      updatedAt: new Date().toISOString(),
      error: null,
    },
    { headers: { 'cache-control': 's-maxage=3600, stale-while-revalidate=86400' } },
  );
}
