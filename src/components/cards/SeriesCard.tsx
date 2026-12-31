import { DataStatus } from '../common/DataStatus';
import { freshnessOf } from '../../utils/dataStatus';
import { changeOf, latestPoint, type SeriesData } from '../../types/series';

/**
 * 系列カード。値・前回比に加え、観測日・出典・鮮度を必ず表示する。
 * 旧画面の「最終更新＝レスポンス時刻」問題を避けるため、観測日を正とする。
 */
export function SeriesCard({ series, digits = 2 }: { series: SeriesData; digits?: number }) {
  const latest = latestPoint(series);
  if (!latest) return null;
  const change = changeOf(series);
  const periodLabel =
    series.frequency === 'monthly' || series.frequency === 'quarterly'
      ? latest.date.slice(0, 7)
      : latest.date;
  return (
    <div className="rounded-xl bg-slate-800 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-slate-400">{series.label}</p>
        <DataStatus freshness={freshnessOf(`${latest.date}T00:00:00Z`, series.frequency)} />
      </div>
      <p className="mt-1 text-xl font-bold text-slate-100">
        {latest.value.toLocaleString('ja-JP', { maximumFractionDigits: digits })}
        <span className="ml-1 text-xs font-normal text-slate-400">{series.unit}</span>
      </p>
      {change && (
        <p className={`text-sm ${change.up ? 'text-emerald-400' : 'text-rose-400'}`}>
          {change.text}
          <span className="ml-1 text-[11px] text-slate-500">前回比</span>
        </p>
      )}
      <p className="mt-1 text-[11px] text-slate-500">
        {periodLabel} ／ {series.source}
        {series.note ? ` ／ ${series.note}` : ''}
      </p>
    </div>
  );
}
