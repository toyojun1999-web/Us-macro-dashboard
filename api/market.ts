import { buildMarketData, envelopeResponse, missingKeyResponse } from './_lib/series.js';

/** GET /api/market — ドル円・ドル広範指数・S&P500・VIX・HYスプレッド・日米金利差 */
export async function GET(): Promise<Response> {
  const apiKey = process.env.FRED_API_KEY?.trim();
  if (!apiKey) return missingKeyResponse();
  const today = new Date().toISOString().slice(0, 10);
  const bundle = await buildMarketData(fetch, apiKey, today);
  return envelopeResponse(bundle, 'FRED / Frankfurter');
}
