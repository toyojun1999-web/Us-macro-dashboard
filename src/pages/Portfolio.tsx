import { useEffect, useMemo, useState } from 'react';
import {
  loadDecisions,
  loadHoldings,
  saveDecisions,
  saveHoldings,
  type DecisionEntry,
  type Holding,
} from '../services/portfolioDb';

/**
 * Portfolio & Decision: 保有・配分・ポジションサイズ・判断履歴。
 * 個人データは端末内IndexedDBのみ。現在価格は手入力（自動取得は未実装）。
 */
export function Portfolio() {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [decisions, setDecisions] = useState<DecisionEntry[]>([]);
  const [form, setForm] = useState({ symbol: '', quantity: '', avgCost: '', currentPrice: '', currency: 'JPY' });
  const [decisionForm, setDecisionForm] = useState({ title: '', hypothesis: '', invalidation: '' });
  const [capital, setCapital] = useState(1000000);
  const [riskPct, setRiskPct] = useState(1);
  const [entry, setEntry] = useState(100);
  const [stop, setStop] = useState(95);

  useEffect(() => {
    void loadHoldings().then(setHoldings);
    void loadDecisions().then(setDecisions);
  }, []);

  const total = useMemo(
    () => holdings.reduce((a, h) => a + h.quantity * h.currentPrice, 0),
    [holdings],
  );
  const positionSize =
    entry > stop && entry > 0 ? Math.floor((capital * (riskPct / 100)) / (entry - stop)) : 0;

  const inputCls = 'rounded bg-slate-900 px-2 py-1 text-sm text-slate-100';

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-slate-100">Portfolio &amp; Decision</h2>
      <p className="text-xs text-slate-400">
        保有と判断履歴はこの端末のIndexedDBにのみ保存され、サーバーやGitHubへ送られません。現在価格は手入力です。
      </p>

      <section className="rounded-xl bg-slate-800 p-4">
        <h3 className="mb-2 text-sm font-bold text-slate-100">保有資産（評価額合計 {total.toLocaleString('ja-JP')}）</h3>
        {holdings.length === 0 ? (
          <p className="text-sm text-slate-400">保有はまだ登録されていません。</p>
        ) : (
          <ul className="space-y-1 text-sm text-slate-200">
            {holdings.map((h) => {
              const value = h.quantity * h.currentPrice;
              const pnl = h.quantity * (h.currentPrice - h.avgCost);
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {h.symbol} {h.quantity} × {h.currentPrice.toLocaleString('ja-JP')} {h.currency}
                    <span className="ml-2 text-slate-400">
                      配分 {total > 0 ? ((value / total) * 100).toFixed(1) : '0'}% ／ 含み損益{' '}
                      <span className={pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {pnl.toLocaleString('ja-JP')}
                      </span>
                    </span>
                  </span>
                  <button
                    className="text-xs text-rose-300 underline"
                    onClick={() => {
                      const next = holdings.filter((x) => x.id !== h.id);
                      setHoldings(next);
                      void saveHoldings(next);
                    }}
                  >
                    削除
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const h: Holding = {
              id: crypto.randomUUID(),
              symbol: form.symbol.toUpperCase(),
              quantity: Number(form.quantity) || 0,
              avgCost: Number(form.avgCost) || 0,
              currentPrice: Number(form.currentPrice) || 0,
              currency: form.currency,
            };
            if (!h.symbol || h.quantity <= 0) return;
            const next = [...holdings, h];
            setHoldings(next);
            void saveHoldings(next);
            setForm({ symbol: '', quantity: '', avgCost: '', currentPrice: '', currency: form.currency });
          }}
        >
          <input className={inputCls} placeholder="銘柄" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} aria-label="銘柄" />
          <input className={inputCls} placeholder="数量" inputMode="decimal" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} aria-label="数量" />
          <input className={inputCls} placeholder="平均取得単価" inputMode="decimal" value={form.avgCost} onChange={(e) => setForm({ ...form, avgCost: e.target.value })} aria-label="平均取得単価" />
          <input className={inputCls} placeholder="現在価格" inputMode="decimal" value={form.currentPrice} onChange={(e) => setForm({ ...form, currentPrice: e.target.value })} aria-label="現在価格" />
          <input className={inputCls} placeholder="通貨" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} aria-label="通貨" />
          <button type="submit" className="rounded bg-sky-600 px-3 py-1 text-sm text-white">追加</button>
        </form>
      </section>

      <section className="rounded-xl bg-slate-800 p-4">
        <h3 className="mb-2 text-sm font-bold text-slate-100">ポジションサイズ計算</h3>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <label className="text-xs text-slate-400">資金<input className={`${inputCls} w-full`} value={capital} onChange={(e) => setCapital(Number(e.target.value) || 0)} /></label>
          <label className="text-xs text-slate-400">許容損失（%）<input className={`${inputCls} w-full`} value={riskPct} onChange={(e) => setRiskPct(Number(e.target.value) || 0)} /></label>
          <label className="text-xs text-slate-400">エントリー価格<input className={`${inputCls} w-full`} value={entry} onChange={(e) => setEntry(Number(e.target.value) || 0)} /></label>
          <label className="text-xs text-slate-400">損切り価格<input className={`${inputCls} w-full`} value={stop} onChange={(e) => setStop(Number(e.target.value) || 0)} /></label>
        </div>
        <p className="mt-2 text-sm text-slate-200">
          数量上限: <span className="font-bold text-sky-300">{positionSize.toLocaleString('ja-JP')}</span>
          <span className="ml-2 text-[11px] text-slate-500">資金×許容損失% ÷（エントリー−損切り）。手数料・スリッページは含みません。</span>
        </p>
      </section>

      <section className="rounded-xl bg-slate-800 p-4">
        <h3 className="mb-2 text-sm font-bold text-slate-100">投資判断履歴</h3>
        {decisions.length === 0 ? (
          <p className="text-sm text-slate-400">判断履歴はまだありません。</p>
        ) : (
          <ul className="space-y-2 text-sm text-slate-200">
            {decisions.map((d) => (
              <li key={d.id} className="rounded bg-slate-900 p-2">
                <p className="font-bold">{d.date} {d.title}</p>
                <p className="text-xs text-slate-300">仮説: {d.hypothesis}</p>
                <p className="text-xs text-slate-400">無効化条件: {d.invalidation}</p>
              </li>
            ))}
          </ul>
        )}
        <form
          className="mt-3 grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!decisionForm.title) return;
            const entryItem: DecisionEntry = {
              id: crypto.randomUUID(),
              date: new Date().toISOString().slice(0, 10),
              title: decisionForm.title,
              hypothesis: decisionForm.hypothesis,
              invalidation: decisionForm.invalidation,
              review: '',
            };
            const next = [entryItem, ...decisions];
            setDecisions(next);
            void saveDecisions(next);
            setDecisionForm({ title: '', hypothesis: '', invalidation: '' });
          }}
        >
          <input className={inputCls} placeholder="判断のタイトル" value={decisionForm.title} onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })} aria-label="判断のタイトル" />
          <input className={inputCls} placeholder="投資仮説" value={decisionForm.hypothesis} onChange={(e) => setDecisionForm({ ...decisionForm, hypothesis: e.target.value })} aria-label="投資仮説" />
          <input className={inputCls} placeholder="無効化条件" value={decisionForm.invalidation} onChange={(e) => setDecisionForm({ ...decisionForm, invalidation: e.target.value })} aria-label="無効化条件" />
          <button type="submit" className="rounded bg-sky-600 px-3 py-1 text-sm text-white">記録する</button>
        </form>
      </section>
    </div>
  );
}
