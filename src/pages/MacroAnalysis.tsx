import { useQuery } from '@tanstack/react-query';
import { fetchMacro } from '../services/seriesService';
import { findSeries, type SeriesBundle } from '../types/series';
import { SeriesCard } from '../components/cards/SeriesCard';
import { LineChart } from '../components/charts/LineChart';
import { ErrorState } from '../components/common/ErrorState';
import { FailuresNote } from '../components/common/FailuresNote';
import { Loading } from '../components/common/Loading';
import { SourceLabel } from '../components/common/SourceLabel';

const RATE_CARDS = ['DFF', 'DGS2', 'DGS10', 'T10Y3M', 'DFII10'];
const MACRO_CARDS = [
  'CPIAUCSL',
  'PCEPILFE',
  'PAYEMS',
  'UNRATE',
  'A191RL1Q225SBEA',
  'ICSA',
  'T10YIE',
  'CES0500000003',
];

function Cards({ bundle, order }: { bundle?: SeriesBundle; order: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
      {order.map((symbol) => {
        const s = findSeries(bundle, symbol);
        return s ? (
          <SeriesCard key={symbol} series={s} digits={symbol === 'ICSA' || symbol === 'PAYEMS' ? 0 : 2} />
        ) : null;
      })}
    </div>
  );
}

export function MacroAnalysis() {
  const macro = useQuery({
    queryKey: ['macro'],
    queryFn: ({ signal }) => fetchMacro(signal),
    retry: 1,
  });
  const data = macro.data?.data ?? undefined;
  const rates = data?.rates;
  const macroBundle = data?.macro;
  const r = (symbol: string) => findSeries(rates, symbol);
  const m = (symbol: string) => findSeries(macroBundle, symbol);
  const chart = (...items: ({ data: ReturnType<typeof r>; type?: 'line' | 'bar'; axis?: 'y' | 'y1' } | undefined)[]) =>
    items.filter((s): s is { data: NonNullable<ReturnType<typeof r>>; type?: 'line' | 'bar'; axis?: 'y' | 'y1' } => !!s?.data);

  return (
    <div className="space-y-4">
      <section>
        <h2 className="text-base font-bold text-slate-100">Macro &amp; Rates</h2>
        {macro.data && <SourceLabel source={macro.data.source} updatedAt={macro.data.updatedAt} />}
      </section>

      {macro.isLoading && <Loading label="マクロデータを取得中…" />}
      {macro.isError && (
        <ErrorState
          message={`マクロデータを取得できません: ${macro.error instanceof Error ? macro.error.message : String(macro.error)}`}
          onRetry={() => void macro.refetch()}
        />
      )}
      {data && (
        <>
          <FailuresNote failures={[...(rates?.failures ?? []), ...(macroBundle?.failures ?? [])]} />
          <h3 className="text-sm font-bold text-slate-300">金利</h3>
          <Cards bundle={rates} order={RATE_CARDS} />
          <LineChart
            title="米金利（短期・長期）"
            series={chart({ data: r('DGS3MO') }, { data: r('DGS2') }, { data: r('DGS10') }, { data: r('DFF') })}
          />
          <LineChart
            title="長短金利差（10年-3M）／実質金利（10年）"
            series={chart({ data: r('T10Y3M') }, { data: r('DFII10') })}
          />

          <h3 className="text-sm font-bold text-slate-300">景気・インフレ</h3>
          <Cards bundle={macroBundle} order={MACRO_CARDS} />
          <LineChart
            title="CPI・PCE（前年比 %）"
            series={chart(
              { data: m('CPIAUCSL') },
              { data: m('CPILFESL') },
              { data: m('PCEPI') },
              { data: m('PCEPILFE') },
            )}
          />
          <LineChart
            title="期待インフレ率（10年）／平均時給前年比"
            series={chart({ data: r('T10YIE') }, { data: m('CES0500000003') })}
          />
          <LineChart
            title="NFP（前月差・千人）／失業率"
            series={chart({ data: m('PAYEMS'), type: 'bar' }, { data: m('UNRATE'), axis: 'y1' })}
          />
          <LineChart
            title="新規失業保険申請（4週平均）／実質GDP成長率"
            series={chart({ data: m('ICSA') }, { data: m('A191RL1Q225SBEA'), type: 'bar', axis: 'y1' })}
          />

          <section className="rounded-xl bg-slate-800 p-4">
            <h3 className="mb-2 text-sm font-bold text-slate-100">指標メモ（取得元）</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="text-slate-400">
                    <th className="py-1 pr-3">指標</th>
                    <th className="py-1 pr-3">系列ID</th>
                    <th className="py-1 pr-3">頻度</th>
                    <th className="py-1">出典・注記</th>
                  </tr>
                </thead>
                <tbody>
                  {[...(rates?.series ?? []), ...(macroBundle?.series ?? [])].map((s) => (
                    <tr key={s.symbol} className="border-t border-slate-700">
                      <td className="py-1 pr-3">{s.label}</td>
                      <td className="py-1 pr-3 font-mono text-sky-300">{s.symbol}</td>
                      <td className="py-1 pr-3">{s.frequency}</td>
                      <td className="py-1">
                        {s.source}
                        {s.note ? ` ／ ${s.note}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
