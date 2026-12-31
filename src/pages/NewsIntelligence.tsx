import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchNews } from '../services/eventsNewsService';
import { ErrorState } from '../components/common/ErrorState';
import { FailuresNote } from '../components/common/FailuresNote';
import { Loading } from '../components/common/Loading';
import { SourceLabel } from '../components/common/SourceLabel';
import { formatJst } from '../utils/time';

const CATEGORIES = ['すべて', '金融政策', 'インフレ', '雇用', 'エネルギー', '地政学', '景気', 'その他'];

/**
 * News & Intelligence: 公式RSS＋GDELTの見出し一覧。
 * 分類・重要度はキーワードのルールベースで、根拠キーワードを表示する。本文は転載しない。
 */
export function NewsIntelligence() {
  const [category, setCategory] = useState('すべて');
  const query = useQuery({
    queryKey: ['news'],
    queryFn: ({ signal }) => fetchNews(signal),
    retry: 1,
  });
  const data = query.data?.data ?? undefined;
  const items = useMemo(
    () => (data?.items ?? []).filter((i) => category === 'すべて' || i.category === category),
    [data, category],
  );

  return (
    <div className="space-y-4">
      <section>
        <h2 className="text-base font-bold text-slate-100">News &amp; Intelligence</h2>
        {query.data && <SourceLabel source={query.data.source} updatedAt={query.data.updatedAt} />}
        <p className="mt-1 text-xs text-slate-400">
          分類と重要度はキーワードによるルールベース判定です（AI要約ではありません）。見出しのみ表示し、本文は原文リンク先で確認してください。
        </p>
      </section>

      <div className="flex flex-wrap gap-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1 text-xs ${
              category === c ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {query.isLoading && <Loading label="ニュースを取得中…" />}
      {query.isError && (
        <ErrorState
          message={`ニュースを取得できません: ${query.error instanceof Error ? query.error.message : String(query.error)}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {data && (
        <>
          <FailuresNote failures={data.failures} />
          {items.length === 0 ? (
            <p className="text-sm text-slate-400">この分類の見出しはありません。</p>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.url} className="rounded-xl bg-slate-800 p-3">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-slate-100 underline decoration-slate-600 hover:text-sky-300"
                  >
                    {item.title}
                  </a>
                  <p className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-slate-400">
                    <span>{item.source}</span>
                    {item.publishedAt && <span>{formatJst(item.publishedAt)}</span>}
                    <span className="rounded bg-slate-700 px-1">{item.category}</span>
                    {item.importance === 'high' && (
                      <span className="rounded bg-rose-900 px-1 text-rose-200">重要</span>
                    )}
                    {item.matchedKeywords.length > 0 && (
                      <span>根拠: {item.matchedKeywords.join('、')}</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
