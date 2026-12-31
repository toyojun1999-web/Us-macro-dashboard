import { useQuery } from '@tanstack/react-query';
import { fetchMarket } from '../services/seriesService';
import { findSeries } from '../types/series';
import { SeriesCard } from '../components/cards/SeriesCard';
import { LineChart } from '../components/charts/LineChart';
import { ErrorState } from '../components/common/ErrorState';
import { FailuresNote } from '../components/common/FailuresNote';
import { Loading } from '../components/common/Loading';
import { SourceLabel } from '../components/common/SourceLabel';
import { EventsPanel } from '../components/EventsPanel';
import { AnalysisPanel } from '../components/AnalysisPanel';
import { StatusPanel } from '../components/StatusPanel';

const CARD_ORDER = ['USDJPY', 'DTWEXBGS', 'SP500', 'VIXCLS', 'BAMLH0A0HYM2', 'JGB10Y', 'JPUS10Y_SPREAD'];

export function MarketOverview() {
  const market = useQuery({
    queryKey: ['market'],
    queryFn: ({ signal }) => fetchMarket(signal),
    retry: 1,
  });
  const bundle = market.data?.data ?? undefined;
  const get = (symbol: string) => findSeries(bundle, symbol);

  return (
    <div className="space-y-4">
      <section>
        <h2 className="text-base font-bold text-slate-100">Market Overview</h2>
        {market.data && <SourceLabel source={market.data.source} updatedAt={market.data.updatedAt} />}
      </section>

      {market.isLoading && <Loading label="市場データを取得中…" />}
      {market.isError && (
        <ErrorState
          message={`市場データを取得できません: ${market.error instanceof Error ? market.error.message : String(market.error)}`}
          onRetry={() => void market.refetch()}
        />
      )}
      {bundle && (
        <>
          <FailuresNote failures={bundle.failures} />
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {CARD_ORDER.map((symbol) => {
              const s = get(symbol);
              return s ? <SeriesCard key={symbol} series={s} /> : null;
            })}
          </div>
          <LineChart
            title="日米金利差(10年)とドル円"
            series={[
              { data: get('JPUS10Y_SPREAD')! },
              { data: get('USDJPY')!, axis: 'y1' as const },
            ].filter((s) => s.data)}
          />
          <LineChart title="米ドル広範指数（DTWEXBGS）" series={[{ data: get('DTWEXBGS')! }].filter((s) => s.data)} />
          <LineChart
            title="S&P500／VIX"
            series={[
              { data: get('SP500')! },
              { data: get('VIXCLS')!, axis: 'y1' as const },
            ].filter((s) => s.data)}
          />
          <LineChart title="HYスプレッド（%）" series={[{ data: get('BAMLH0A0HYM2')! }].filter((s) => s.data)} />
          <AnalysisPanel />
          <EventsPanel />
          <StatusPanel />
          <p className="text-sm text-slate-400">
            旧画面の手入力項目（予定・ニュース・アラート・要約・更新状況）はすべて自動化へ移行済みです。
            <a href="/legacy.html" className="mx-1 text-sky-400 underline">
              既存ダッシュボード
            </a>
            は比較用に残しています。
          </p>
        </>
      )}
    </div>
  );
}
