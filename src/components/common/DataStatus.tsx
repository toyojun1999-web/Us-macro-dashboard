import type { Freshness } from '../../utils/dataStatus';

const LABEL: Record<Freshness, { text: string; cls: string }> = {
  fresh: { text: '最新', cls: 'bg-emerald-900 text-emerald-300' },
  stale: { text: '古いデータ', cls: 'bg-amber-900 text-amber-300' },
  unknown: { text: '鮮度不明', cls: 'bg-slate-700 text-slate-300' },
};

export function DataStatus({ freshness }: { freshness: Freshness }) {
  const { text, cls } = LABEL[freshness];
  return <span className={`rounded px-1.5 py-0.5 text-[11px] ${cls}`}>{text}</span>;
}
