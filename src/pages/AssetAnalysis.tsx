import { useQuery } from '@tanstack/react-query';
import { fetchAssets } from '../services/seriesService';
import { findSeries, type SeriesData } from '../types/series';
import { SeriesCard } from '../components/cards/SeriesCard';
import { LineChart } from '../components/charts/LineChart';
import { ErrorState } from '../components/common/ErrorState';
import { FailuresNote } from '../components/common/FailuresNote';
import { Loading } from '../components/common/Loading';
import { SourceLabel } from '../components/common/SourceLabel';
import { macd, rsi, sma } from '../utils/quant';

function TechTable({ series }: { series: (SeriesData | undefined)[] }) {
  const rows = series.filter((s): s is SeriesData => !!s);
  return (
    <section className="rounded-xl bg-slate-800 p-4">
      <h3 className="mb-2 text-sm font-bold text-slate-100">テクニカル指標（終値ベース）</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr className="text-slate-400">
              <th className="py-1 pr-3">資産</th>
              <th className="py-1 pr-3">現在値</th>
              <th className="py-1 pr-3">SMA20</th>
              <th className="py-1 pr-3">SMA50</th>
              <th className="py-1 pr-3">SMA200</th>
              <th className="py-1 pr-3">RSI14</th>
              <th className="py-1">MACD / シグナル</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const latest = s.points[s.points.length - 1]?.value;
              const m = macd(s.points);
              const f = (v: number | null | undefined, d = 2) =>
                v === null || v === undefined ? '—' : v.toLocaleString('ja-JP', { maximumFractionDigits: d });
              return (
                <tr key={s.symbol} className="border-t border-slate-700">
                  <td className="py-1 pr-3">{s.label}</td>
                  <td className="py-1 pr-3">{f(latest)}</td>
                  <td className="py-1 pr-3">{f(sma(s.points, 20))}</td>
                  <td className="py-1 pr-3">{f(sma(s.points, 50))}</td>
                  <td className="py-1 pr-3">{f(sma(s.points, 200))}</td>
                  <td className="py-1 pr-3">{f(rsi(s.points), 1)}</td>
                  <td className="py-1">{m ? `${f(m.macd)} / ${f(m.signal)}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        ATRは高値・安値が必要なため終値のみの系列では計算しません。指標はタイミング補助であり売買推奨ではありません。
      </p>
    </section>
  );
}

export function AssetAnalysis() {
  const query = useQuery({
    queryKey: ['assets'],
    queryFn: ({ signal }) => fetchAssets(signal),
    retry: 1,
  });
  const data = query.data?.data ?? undefined;
  const get = (symbol: string) => findSeries(data, symbol);
  const chart = (symbol: string) => {
    const s = get(symbol);
    return s ? [{ data: s }] : [];
  };

  return (
    <div className="space-y-4">
      <section>
        <h2 className="text-base font-bold text-slate-100">Asset Analysis</h2>
        {query.data && <SourceLabel source={query.data.source} updatedAt={query.data.updatedAt} />}
      </section>
      {query.isLoading && <Loading label="資産データを取得中…" />}
      {query.isError && (
        <ErrorState
          message={`資産データを取得できません: ${query.error instanceof Error ? query.error.message : String(query.error)}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {data && (
        <>
          <FailuresNote failures={data.failures} />
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {data.series.map((s) => (
              <SeriesCard key={s.symbol} series={s} digits={s.symbol === 'BTCUSD' ? 0 : 2} />
            ))}
          </div>
          <LineChart title="GOLD（参考換算 USD/oz）" series={chart('GOLD')} />
          <LineChart title="NASDAQ100" series={chart('NASDAQ100')} />
          <LineChart title="日経平均株価（FRED日次終値）" series={chart('NIKKEI225')} />
          <LineChart title="BTC/USD（Coinbase日足）" series={chart('BTCUSD')} />
          <LineChart title="WTI／Brent原油（EIAスポット）" series={[...chart('DCOILWTICO'), ...chart('DCOILBRENTEU')]} />
          <LineChart
            title="EUR/USD・GBP/USD（ECB参照レート）"
            series={[...chart('EURUSD'), ...chart('GBPUSD')]}
          />
          <TechTable series={data.series} />
          {data.curve && (
            <section className="rounded-xl bg-slate-800 p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-100">
                日本イールドカーブ（財務省、{data.curve.date} vs {data.curve.previousDate}）
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead>
                    <tr className="text-slate-400">
                      <th className="py-1 pr-3">年限</th>
                      {data.curve.tenors.map((t) => (
                        <th key={t.years} className="py-1 pr-2">{t.years}年</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-slate-700">
                      <td className="py-1 pr-3">{data.curve.date}</td>
                      {data.curve.tenors.map((t) => (
                        <td key={t.years} className="py-1 pr-2">{t.value.toFixed(3)}</td>
                      ))}
                    </tr>
                    <tr className="border-t border-slate-700 text-slate-400">
                      <td className="py-1 pr-3">{data.curve.previousDate}</td>
                      {data.curve.previous.map((t) => (
                        <td key={t.years} className="py-1 pr-2">{t.value.toFixed(3)}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <p className="text-sm text-slate-400">
            TOPIXはJ-Quants無料プランでは取得できない（指数日足は有料プラン以上）ため未実装です。日経平均はFREDの日次終値で、数日遅れる場合があります。GOLDはポーランド中央銀行の金価格をドル換算した参考値で、現物スポット価格ではありません。
          </p>
        </>
      )}
    </div>
  );
}
