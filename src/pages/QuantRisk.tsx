import { useQuery } from '@tanstack/react-query';
import { fetchAssets, fetchMarket } from '../services/seriesService';
import type { SeriesData } from '../types/series';
import { ErrorState } from '../components/common/ErrorState';
import { Loading } from '../components/common/Loading';
import { annualizedVol, correlation, historicalVarCvar, maxDrawdown } from '../utils/quant';

const PAIRS: [string, string][] = [
  ['GOLD', 'SP500'],
  ['USDJPY', 'JPUS10Y_SPREAD'],
  ['BTCUSD', 'NASDAQ100'],
  ['SP500', 'VIXCLS'],
  ['GOLD', 'USDJPY'],
  ['NASDAQ100', 'SP500'],
];

export function QuantRisk() {
  const market = useQuery({ queryKey: ['market'], queryFn: ({ signal }) => fetchMarket(signal), retry: 1 });
  const assets = useQuery({ queryKey: ['assets'], queryFn: ({ signal }) => fetchAssets(signal), retry: 1 });
  const all: SeriesData[] = [
    ...(market.data?.data?.series ?? []),
    ...(assets.data?.data?.series ?? []),
  ];
  const bySymbol = new Map(all.map((s) => [s.symbol, s]));
  const targets = ['SP500', 'NASDAQ100', 'GOLD', 'BTCUSD', 'USDJPY']
    .map((s) => bySymbol.get(s))
    .filter((s): s is SeriesData => !!s);
  const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-slate-100">Quant &amp; Risk</h2>
      {(market.isLoading || assets.isLoading) && <Loading label="データを取得中…" />}
      {(market.isError || assets.isError) && (
        <ErrorState message="データを取得できませんでした" onRetry={() => { void market.refetch(); void assets.refetch(); }} />
      )}
      {targets.length > 0 && (
        <>
          <section className="rounded-xl bg-slate-800 p-4">
            <h3 className="mb-2 text-sm font-bold text-slate-100">リスク指標（取得期間内）</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="text-slate-400">
                    <th className="py-1 pr-3">資産</th>
                    <th className="py-1 pr-3">年率ボラティリティ</th>
                    <th className="py-1 pr-3">最大ドローダウン</th>
                    <th className="py-1 pr-3">VaR95（日次）</th>
                    <th className="py-1 pr-3">CVaR95（日次）</th>
                    <th className="py-1">VaR99（日次）</th>
                  </tr>
                </thead>
                <tbody>
                  {targets.map((s) => {
                    const v95 = historicalVarCvar(s.points, 0.95);
                    const v99 = historicalVarCvar(s.points, 0.99);
                    return (
                      <tr key={s.symbol} className="border-t border-slate-700">
                        <td className="py-1 pr-3">{s.label}</td>
                        <td className="py-1 pr-3">{pct(annualizedVol(s.points))}</td>
                        <td className="py-1 pr-3">{pct(maxDrawdown(s.points))}</td>
                        <td className="py-1 pr-3">{pct(v95?.var ?? null)}</td>
                        <td className="py-1 pr-3">{pct(v95?.cvar ?? null)}</td>
                        <td className="py-1">{pct(v99?.var ?? null)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              VaR/CVaRは過去の日次リターン分布によるヒストリカル法です。将来の損失上限ではありません。
            </p>
          </section>
          <section className="rounded-xl bg-slate-800 p-4">
            <h3 className="mb-2 text-sm font-bold text-slate-100">相関（日次リターン）</h3>
            <ul className="space-y-1 text-sm text-slate-200">
              {PAIRS.map(([a, b]) => {
                const sa = bySymbol.get(a);
                const sb = bySymbol.get(b);
                const c = sa && sb ? correlation(sa.points, sb.points) : null;
                return (
                  <li key={`${a}-${b}`} className="flex justify-between">
                    <span>{sa?.label ?? a} × {sb?.label ?? b}</span>
                    <span className="font-mono text-sky-300">{c === null ? '—' : c.toFixed(2)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[11px] text-slate-500">相関は因果関係を示しません。期間により大きく変わります。</p>
          </section>
        </>
      )}
    </div>
  );
}
