import { useQuery } from '@tanstack/react-query';
import { fetchStatus } from '../services/eventsNewsService';
import { ErrorState } from './common/ErrorState';
import { Loading } from './common/Loading';

/** データ更新状況（自動集計）。旧画面の手入力Statusの置換。 */
export function StatusPanel() {
  const query = useQuery({ queryKey: ['status'], queryFn: ({ signal }) => fetchStatus(signal), retry: 1 });
  const rows = query.data?.data?.rows ?? [];
  const failed = rows.filter((r) => !r.ok);
  return (
    <section className="rounded-xl bg-slate-800 p-4">
      <h3 className="mb-2 text-sm font-bold text-slate-100">データ更新状況（自動集計）</h3>
      {query.isLoading && <Loading label="取得状況を集計中…" />}
      {query.isError && (
        <ErrorState
          message={`更新状況を取得できません: ${query.error instanceof Error ? query.error.message : String(query.error)}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {rows.length > 0 && (
        <>
          <p className="mb-2 text-sm text-slate-400">
            全{rows.length}系列中 {rows.length - failed.length}系列が取得成功
            {failed.length > 0 ? `、${failed.length}系列が失敗（下表に明示）` : ''}。
            日付は各系列の最終観測日です。
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="text-slate-500">
                  <th className="py-1 pr-2">区分</th><th className="py-1 pr-2">系列</th>
                  <th className="py-1 pr-2">出典</th><th className="py-1 pr-2">最終観測日</th><th className="py-1 pr-2">品質</th><th className="py-1">判定理由</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-700">
                    <td className="py-1 pr-2">{r.group}</td>
                    <td className="py-1 pr-2">{r.label}</td>
                    <td className="py-1 pr-2">{r.source}</td>
                    <td className="py-1 pr-2">{r.latestDate ?? '-'}</td>
                    <td className={`py-1 pr-2 font-bold ${r.quality === 'VERIFIED' || r.quality === 'VALID' ? 'text-emerald-400' : r.quality === 'DELAYED' ? 'text-amber-400' : 'text-rose-400'}`}>
                      {r.quality}
                    </td>
                    <td className="py-1">{r.ok ? r.qualityReason : `失敗: ${r.error ?? ''}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
