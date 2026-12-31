import { useQuery } from '@tanstack/react-query';
import { PAGES } from '../constants/pages';
import { fetchHealth } from '../services/healthService';
import { ErrorState } from '../components/common/ErrorState';
import { Loading } from '../components/common/Loading';
import { SourceLabel } from '../components/common/SourceLabel';
import { PlaceholderPage } from './PlaceholderPage';

export function MarketOverview() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    retry: 1,
  });
  const def = PAGES[0]!;

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-slate-800 p-4">
        <h2 className="text-base font-bold text-slate-100">システム状態</h2>
        <div className="mt-3">
          {health.isLoading && <Loading label="API接続を確認中…" />}
          {health.isError && (
            <ErrorState
              message={`APIに接続できません: ${health.error instanceof Error ? health.error.message : String(health.error)}（ローカルプレビューでは /api は動作しません。Vercel環境で確認してください）`}
              onRetry={() => void health.refetch()}
            />
          )}
          {health.data && (
            <div className="text-sm text-slate-200">
              <p>
                API: <span className="text-emerald-400">正常</span>（{health.data.data?.service} v
                {health.data.data?.version}）
              </p>
              <SourceLabel source={health.data.source} updatedAt={health.data.updatedAt} />
            </div>
          )}
        </div>
        <p className="mt-3 text-sm text-slate-300">
          移行が完了するまで、既存の表示は
          <a href="/legacy.html" className="mx-1 text-sky-400 underline">
            既存ダッシュボード
          </a>
          でそのまま利用できます。
        </p>
      </section>
      <PlaceholderPage def={def} />
    </div>
  );
}
