export function Loading({ label = '読み込み中…' }: { label?: string }) {
  return <div className="rounded-lg bg-slate-800 p-4 text-sm text-slate-300">{label}</div>;
}
