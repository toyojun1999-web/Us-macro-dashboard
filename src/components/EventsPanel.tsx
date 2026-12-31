import { useQuery } from '@tanstack/react-query';
import { fetchEvents } from '../services/eventsNewsService';
import { ErrorState } from './common/ErrorState';
import { FailuresNote } from './common/FailuresNote';
import { Loading } from './common/Loading';

/** 今後14日間の主要イベント（自動取得）。旧画面の手入力Calendarの置換。 */
export function EventsPanel() {
  const query = useQuery({
    queryKey: ['events'],
    queryFn: ({ signal }) => fetchEvents(signal),
    retry: 1,
  });
  const data = query.data?.data ?? undefined;
  return (
    <section className="rounded-xl bg-slate-800 p-4">
      <h3 className="mb-2 text-sm font-bold text-slate-100">今後14日間の予定</h3>
      {query.isLoading && <Loading label="イベント日程を取得中…" />}
      {query.isError && (
        <ErrorState
          message={`イベント日程を取得できません: ${query.error instanceof Error ? query.error.message : String(query.error)}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {data && (
        <>
          <FailuresNote failures={data.failures} />
          {data.events.length === 0 ? (
            <p className="text-sm text-slate-400">14日以内の主要イベントは確認できませんでした。</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {data.events.map((e) => (
                <li key={`${e.date}-${e.name}`} className="flex flex-wrap gap-x-2 text-slate-200">
                  <span className="font-mono text-sky-300">{e.date}</span>
                  <span>{e.name}</span>
                  <span className="text-slate-400">{e.jstNote}</span>
                  {e.importance === 'high' && (
                    <span className="rounded bg-rose-900 px-1 text-[11px] text-rose-200">重要</span>
                  )}
                  <span className="text-[11px] text-slate-500">{e.source}</span>
                </li>
              ))}
            </ul>
          )}
          {data.coverageNote && <p className="mt-2 text-[11px] text-amber-300">{data.coverageNote}</p>}
        </>
      )}
    </section>
  );
}
