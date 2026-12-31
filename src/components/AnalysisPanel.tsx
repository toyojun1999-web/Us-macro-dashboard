import { useQuery } from '@tanstack/react-query';
import { fetchAnalysis } from '../services/seriesService';
import { ErrorState } from './common/ErrorState';
import { Loading } from './common/Loading';

/** ルールベース分析（改善案C）。確率表示なし、FACT/INFERENCE/UNKNOWN分離。 */
export function AnalysisPanel() {
  const query = useQuery({
    queryKey: ['analysis'],
    queryFn: ({ signal }) => fetchAnalysis(signal),
    retry: 1,
  });
  const data = query.data?.data ?? undefined;
  return (
    <section className="rounded-xl bg-slate-800 p-4">
      <h3 className="mb-1 text-sm font-bold text-slate-100">ルールベース分析</h3>
      <p className="mb-2 text-[11px] text-slate-500">
        取得データへの条件式判定です（AI生成ではありません）。確率は検証済みモデルがないため表示しません。
      </p>
      {query.isLoading && <Loading label="分析中…" />}
      {query.isError && (
        <ErrorState
          message={`分析を取得できません: ${query.error instanceof Error ? query.error.message : String(query.error)}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {data && (
        <div className="space-y-3 text-sm text-slate-200">
          <p>
            Market Regime: <span className="font-bold text-sky-300">{data.regime}</span>
            <span className="ml-2 text-[11px] text-slate-400">{data.regimeBasis.join(' ／ ')}</span>
          </p>
          {data.alerts.length > 0 && (
            <ul className="space-y-1">
              {data.alerts.map((a) => (
                <li
                  key={a.text}
                  className={`rounded px-2 py-1 text-xs ${
                    a.level === 'high' ? 'bg-rose-950 text-rose-200' : 'bg-amber-950 text-amber-200'
                  }`}
                >
                  {a.text}
                </li>
              ))}
            </ul>
          )}
          <div>
            <p className="font-bold text-slate-300">FACT（確認できた事実）</p>
            <ul className="list-inside list-disc text-slate-300">
              {data.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-bold text-slate-300">INFERENCE（推論）</p>
            <ul className="list-inside list-disc text-slate-300">
              {data.inferences.length > 0 ? (
                data.inferences.map((f) => <li key={f}>{f}</li>)
              ) : (
                <li>条件に合う推論はありません</li>
              )}
            </ul>
          </div>
          <div>
            <p className="font-bold text-slate-300">UNKNOWN（不明点）</p>
            <ul className="list-inside list-disc text-slate-400">
              {data.unknowns.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {data.scenarios.map((sc) => (
              <div key={sc.name} className="rounded-lg bg-slate-900 p-3">
                <p className="font-bold text-slate-100">{sc.name}シナリオ</p>
                <p className="mt-1 text-xs text-slate-300">条件: {sc.condition}</p>
                <p className="mt-1 text-xs text-slate-300">含意: {sc.implication}</p>
                <p className="mt-1 text-xs text-slate-400">反証: {sc.invalidation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
