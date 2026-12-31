/**
 * 改善案C: ルールベース分析（有料AI API不使用）。
 * 取得済みデータへの条件式判定のみで、FACT / INFERENCE / UNKNOWN を分離する。
 * 確率は表示しない（過去データで検証したモデルがないため）。
 * シナリオには成立条件と反証条件を付ける。
 */
import type { SeriesBundle, SeriesData } from './series.js';

export interface AnalysisResult {
  regime: string;
  regimeBasis: string[];
  facts: string[];
  inferences: string[];
  unknowns: string[];
  alerts: { level: 'high' | 'medium'; text: string }[];
  scenarios: { name: string; condition: string; implication: string; invalidation: string }[];
}

function find(bundle: SeriesBundle, symbol: string): SeriesData | undefined {
  return bundle.series.find((s) => s.symbol === symbol);
}
function latest(s: SeriesData | undefined): number | null {
  return s && s.points.length > 0 ? s.points[s.points.length - 1]!.value : null;
}
function changeOver(s: SeriesData | undefined, n: number): number | null {
  if (!s || s.points.length <= n) return null;
  return s.points[s.points.length - 1]!.value - s.points[s.points.length - 1 - n]!.value;
}
function pctOver(s: SeriesData | undefined, n: number): number | null {
  if (!s || s.points.length <= n) return null;
  const a = s.points[s.points.length - 1]!.value;
  const b = s.points[s.points.length - 1 - n]!.value;
  return b !== 0 ? ((a - b) / b) * 100 : null;
}
const fmt = (v: number, d = 2) => v.toFixed(d);
const signed = (v: number, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;

export function buildAnalysis(
  market: SeriesBundle,
  rates: SeriesBundle,
  macro: SeriesBundle,
): AnalysisResult {
  const facts: string[] = [];
  const inferences: string[] = [];
  const unknowns: string[] = [];
  const alerts: AnalysisResult['alerts'] = [];
  const regimeBasis: string[] = [];

  const vix = find(market, 'VIXCLS');
  const hy = find(market, 'BAMLH0A0HYM2');
  const spx = find(market, 'SP500');
  const usdjpy = find(market, 'USDJPY');
  const spread = find(market, 'JPUS10Y_SPREAD');
  const real10 = find(rates, 'DFII10');
  const curve = find(rates, 'T10Y3M');
  const corePce = find(macro, 'PCEPILFE');
  const unrate = find(macro, 'UNRATE');

  const vixV = latest(vix);
  const hyV = latest(hy);
  const realV = latest(real10);
  const curveV = latest(curve);
  const corePceV = latest(corePce);
  const unrateV = latest(unrate);

  if (vixV !== null) {
    facts.push(`VIXは${fmt(vixV, 1)}（5営業日変化 ${signed(changeOver(vix, 5) ?? 0, 1)}）`);
    if (vixV >= 30) alerts.push({ level: 'high', text: `VIXが${fmt(vixV, 1)}と高水準。リスク資産の変動拡大に注意` });
    else if (vixV >= 20) alerts.push({ level: 'medium', text: `VIXが${fmt(vixV, 1)}と警戒水準` });
  }
  if (hyV !== null) {
    facts.push(`HYスプレッドは${fmt(hyV)}%（20営業日変化 ${signed((changeOver(hy, 20) ?? 0) * 100, 0)}bp）`);
    if (hyV >= 5) alerts.push({ level: 'high', text: `HYスプレッドが${fmt(hyV)}%と信用ストレス水準` });
    else if ((changeOver(hy, 20) ?? 0) >= 0.5)
      alerts.push({ level: 'medium', text: 'HYスプレッドが20営業日で50bp以上拡大' });
  }
  if (curveV !== null) {
    facts.push(`長短金利差（10年-3M）は${signed(curveV)}%`);
    if (curveV < 0) alerts.push({ level: 'medium', text: 'イールドカーブが逆転（10年<3M）' });
  }
  if (realV !== null) {
    facts.push(`米10年実質金利は${fmt(realV)}%（20営業日変化 ${signed((changeOver(real10, 20) ?? 0) * 100, 0)}bp）`);
  }
  if (corePceV !== null) facts.push(`コアPCE前年比は${fmt(corePceV, 1)}%`);
  if (unrateV !== null) facts.push(`米失業率は${fmt(unrateV, 1)}%`);
  const spxPct = pctOver(spx, 20);
  if (spxPct !== null) facts.push(`S&P500は20営業日で${signed(spxPct, 1)}%`);
  const jpyPct = pctOver(usdjpy, 20);
  const spreadChg = changeOver(spread, 20);
  if (jpyPct !== null) facts.push(`ドル円は20営業日で${signed(jpyPct, 1)}%（ECB参照レート）`);

  // 推論は条件式の結果として明示し、断定しない
  if (vixV !== null && hyV !== null) {
    if (vixV < 20 && hyV < 4) inferences.push('VIXとHYスプレッドがともに低位のため、市場は当面の信用・流動性ストレスを強く織り込んでいないと推論できる');
    else if (vixV >= 25 || hyV >= 5) inferences.push('VIXまたはHYスプレッドの水準から、リスク回避が強まっていると推論できる');
  }
  if (jpyPct !== null && spreadChg !== null) {
    if (Math.sign(jpyPct) !== Math.sign(spreadChg) && Math.abs(jpyPct) > 1)
      inferences.push('ドル円の動きが日米金利差の変化と逆方向のため、金利差以外の要因（ポジション・介入警戒等）の影響が疑われる');
    else if (Math.abs(spreadChg) > 0.1)
      inferences.push('ドル円は日米金利差の変化と同方向に動いており、金利差が主因の一つと推論できる');
  }
  if (corePceV !== null && realV !== null) {
    if (corePceV > 3 && realV > 1.5)
      inferences.push('コアPCEが3%超で実質金利も高位のため、金融引き締めの長期化が資産価格の重しになりやすい環境と推論できる');
    else if (corePceV < 2.5)
      inferences.push('コアPCEが2.5%未満まで低下しており、インフレ面の制約は緩和方向と推論できる');
  }

  unknowns.push('市場コンセンサス（予想値）との差は取得していないため、サプライズの有無は判定できない');
  unknowns.push('ポジションの偏り（投機筋ポジション等）は未取得のため、巻き戻しリスクは評価できない');
  if (market.failures.length + rates.failures.length + macro.failures.length > 0)
    unknowns.push('一部系列の取得に失敗しているため、判定の前提データが欠けている');

  // Regime判定（景気・インフレの方向を簡易ルールで）
  let regime = '判定保留';
  if (corePceV !== null && unrateV !== null) {
    const inflationHigh = corePceV >= 3;
    const laborWeak = (changeOver(unrate, 6) ?? 0) >= 0.3;
    if (inflationHigh && laborWeak) regime = 'Stagflation寄り';
    else if (inflationHigh) regime = 'Reflation寄り';
    else if (laborWeak) regime = 'Disinflation寄り（景気減速）';
    else regime = 'Goldilocks寄り';
    regimeBasis.push(`コアPCE前年比${fmt(corePceV, 1)}%（3%以上を高インフレと判定）`);
    regimeBasis.push(`失業率の6か月変化${signed(changeOver(unrate, 6) ?? 0, 1)}pt（+0.3pt以上を労働悪化と判定）`);
  }
  if (vixV !== null && vixV >= 30) {
    regime = 'Crisis / Risk-off';
    regimeBasis.push(`VIX${fmt(vixV, 1)}（30以上）`);
  }

  const scenarios = [
    {
      name: '強気',
      condition: 'コアPCE前年比が2.5%未満へ低下し、VIXが20未満、HYスプレッドが4%未満を維持',
      implication: '実質金利低下とリスク選好で株式・GOLDに追い風、ドル円は金利差縮小で円高方向',
      invalidation: 'コアPCEが3%超へ再加速、またはHYスプレッドが5%超へ拡大',
    },
    {
      name: '中立',
      condition: 'コアPCEが2.5〜3.5%で横ばい、VIX20前後、長短金利差が小幅で推移',
      implication: '金利・為替はレンジ、銘柄選別が相対的に重要',
      invalidation: '上記強気・弱気の条件が成立した場合',
    },
    {
      name: '弱気',
      condition: 'HYスプレッドが5%超、またはVIXが30超、失業率が6か月で0.3pt以上上昇',
      implication: '信用収縮とリスク回避で株式下落、ドル・円への逃避とGOLD需要増の可能性',
      invalidation: 'HYスプレッドが4%未満へ縮小し、VIXが20未満へ低下',
    },
  ];

  return { regime, regimeBasis, facts, inferences, unknowns, alerts, scenarios };
}
