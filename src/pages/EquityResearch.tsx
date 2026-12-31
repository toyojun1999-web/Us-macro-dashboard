import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchEquity } from '../services/seriesService';
import { ErrorState } from '../components/common/ErrorState';
import { Loading } from '../components/common/Loading';
import { dcfValue } from '../utils/quant';

/**
 * Equity Research: SEC EDGAR財務＋DCF計算。
 * DCFは入力前提に強く依存するため、入力値・計算式・感応度を明示し、確定値として扱わない。
 */
export function EquityResearch() {
  const [ticker, setTicker] = useState('NVDA');
  const [submitted, setSubmitted] = useState('NVDA');
  const [fcf, setFcf] = useState(10000000000);
  const [growth, setGrowth] = useState(10);
  const [discount, setDiscount] = useState(9);
  const [terminal, setTerminal] = useState(2.5);
  const [years, setYears] = useState(5);
  const [shares, setShares] = useState(1000000000);

  const query = useQuery({
    queryKey: ['equity', submitted],
    queryFn: ({ signal }) => fetchEquity(submitted, signal),
    retry: 1,
  });
  const data = query.data?.data ?? undefined;

  const base = useMemo(
    () =>
      dcfValue({
        fcf,
        growthRate: growth / 100,
        discountRate: discount / 100,
        terminalGrowth: terminal / 100,
        years,
        shares,
      }),
    [fcf, growth, discount, terminal, years, shares],
  );

  const inputCls = 'w-full rounded bg-slate-900 px-2 py-1 text-sm text-slate-100';
  const num = (v: string) => Number(v.replace(/,/g, '')) || 0;

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-slate-100">Equity Research</h2>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(ticker.trim().toUpperCase());
        }}
      >
        <input
          value={ticker}
          onChange={(e) => setTicker(e.target.value)}
          className="rounded bg-slate-800 px-3 py-2 text-sm text-slate-100"
          aria-label="ティッカー"
          placeholder="NVDA"
        />
        <button type="submit" className="rounded bg-sky-600 px-4 py-2 text-sm text-white">
          SEC財務を取得
        </button>
      </form>

      {query.isLoading && <Loading label="SEC EDGARから取得中…" />}
      {query.isError && (
        <ErrorState
          message={`財務データを取得できません: ${query.error instanceof Error ? query.error.message : String(query.error)}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {data && (
        <section className="rounded-xl bg-slate-800 p-4">
          <h3 className="mb-2 text-sm font-bold text-slate-100">
            {data.name}（{data.ticker}）直近年次財務
          </h3>
          <ul className="space-y-1 text-sm text-slate-200">
            {data.metrics.map((m) => (
              <li key={m.label} className="flex flex-wrap justify-between gap-2">
                <span>{m.label}</span>
                <span className="font-mono">
                  {m.value.toLocaleString('ja-JP')} {m.unit}
                  <span className="ml-2 text-[11px] text-slate-500">
                    {m.periodEnd} / {m.form}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-500">
            出典: SEC EDGAR companyfacts。株価は含みません。FCFは営業CF−設備投資で近似できます。
          </p>
        </section>
      )}

      <section className="rounded-xl bg-slate-800 p-4">
        <h3 className="mb-2 text-sm font-bold text-slate-100">DCF計算（前提入力型）</h3>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <label className="text-xs text-slate-400">FCF（USD）<input className={inputCls} value={fcf} onChange={(e) => setFcf(num(e.target.value))} /></label>
          <label className="text-xs text-slate-400">FCF成長率（%/年）<input className={inputCls} value={growth} onChange={(e) => setGrowth(num(e.target.value))} /></label>
          <label className="text-xs text-slate-400">割引率（%）<input className={inputCls} value={discount} onChange={(e) => setDiscount(num(e.target.value))} /></label>
          <label className="text-xs text-slate-400">ターミナル成長率（%）<input className={inputCls} value={terminal} onChange={(e) => setTerminal(num(e.target.value))} /></label>
          <label className="text-xs text-slate-400">予測年数<input className={inputCls} value={years} onChange={(e) => setYears(num(e.target.value))} /></label>
          <label className="text-xs text-slate-400">発行済株式数<input className={inputCls} value={shares} onChange={(e) => setShares(num(e.target.value))} /></label>
        </div>
        <p className="mt-3 text-sm text-slate-200">
          1株価値（前提条件付き）:{' '}
          <span className="font-bold text-sky-300">
            {base === null ? '計算不可（割引率≦ターミナル成長率等）' : `$${base.toFixed(2)}`}
          </span>
        </p>
        <div className="mt-2 overflow-x-auto">
          <table className="text-left text-xs text-slate-300">
            <thead>
              <tr className="text-slate-400">
                <th className="py-1 pr-3">感応度（割引率\成長率）</th>
                {[-2, 0, 2].map((dg) => (
                  <th key={dg} className="py-1 pr-3">{growth + dg}%</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[-1, 0, 1].map((dd) => (
                <tr key={dd} className="border-t border-slate-700">
                  <td className="py-1 pr-3">{discount + dd}%</td>
                  {[-2, 0, 2].map((dg) => {
                    const v = dcfValue({
                      fcf,
                      growthRate: (growth + dg) / 100,
                      discountRate: (discount + dd) / 100,
                      terminalGrowth: terminal / 100,
                      years,
                      shares,
                    });
                    return (
                      <td key={dg} className="py-1 pr-3">
                        {v === null ? '—' : `$${v.toFixed(2)}`}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          計算式: Σ FCF×(1+g)^t/(1+r)^t ＋ ターミナルバリュー。結果は前提で大きく変わるため、適正株価の確定値ではありません。
        </p>
      </section>
    </div>
  );
}
