import type { PageId } from '../stores/uiStore';

export interface PageDef {
  id: PageId;
  label: string;
  phase: string;
  description: string;
  items: string[];
}

export const PAGES: PageDef[] = [
  {
    id: 'overview',
    label: 'Market Overview',
    phase: 'Phase 2で移行済み（GOLD/日本株/BTCはPhase 3）',
    description: '主要市場の一覧。既存ダッシュボードのカード・グラフはここへ移行します。',
    items: ['米10年債・2年債・実質金利', 'DXY / USDJPY / EURUSD', 'GOLD', 'S&P500 / NASDAQ100', '日経平均 / TOPIX', 'BTC'],
  },
  {
    id: 'macro',
    label: 'Macro & Rates',
    phase: 'Phase 2で移行済み',
    description: '金利・インフレ・雇用・景気。既存のCPI/PCE/NFP/失業率/GDP表示をここへ移行します。',
    items: ['FF金利・イールドカーブ', 'CPI / コアCPI', 'PCE / コアPCE', 'NFP / 失業率', 'GDP'],
  },
  {
    id: 'assets',
    label: 'Asset Analysis',
    phase: 'Phase 3で実装済み（日経平均・TOPIXは未実装）',
    description: 'GOLD・為替・指数・BTCのチャートとテクニカル指標。',
    items: ['ローソク足', 'SMA / EMA / RSI / MACD / ATR', 'ボラティリティ', 'サポート・レジスタンス'],
  },
  {
    id: 'equity',
    label: 'Equity Research',
    phase: 'Phase 5で実装済み（SEC財務＋DCF）',
    description: '米国株・日本株の企業分析とDCF。財務データはSEC EDGARを優先します。',
    items: ['売上・EPS・営業利益率・FCF', 'PER / PEG / ROIC', 'DCF分析（入力値と計算式を明示）'],
  },
  {
    id: 'news',
    label: 'News & Intelligence',
    phase: 'Phase 2で移行済み（公式RSS＋GDELT）',
    description: '公的機関・企業IR・RSSのニュース。出典・公開日時・原文リンクを必ず表示します。',
    items: ['FRB / ECB / BOJ / BLS / BEA / SEC / EIA', '分類と重要度', '原文リンク'],
  },
  {
    id: 'quant',
    label: 'Quant & Risk',
    phase: 'Phase 4で実装済み',
    description: '相関・ボラティリティ・ドローダウン・VaR/CVaRなどの定量分析。',
    items: ['相関係数・回帰', '年率ボラティリティ', '最大ドローダウン', 'シャープ / Sortino', 'VaR / CVaR'],
  },
  {
    id: 'portfolio',
    label: 'Portfolio & Decision',
    phase: 'Phase 6で実装済み（IndexedDB）',
    description: '保有資産と投資判断履歴。個人データは端末内（IndexedDB）にのみ保存します。',
    items: ['資産配分・含み損益', 'ポジションサイズ', '投資判断履歴と振り返り'],
  },
];
