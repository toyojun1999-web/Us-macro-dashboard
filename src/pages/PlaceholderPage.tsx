import type { PageDef } from '../constants/pages';

/**
 * 未実装画面の正直な表示。架空データを出さず「開発中」と明記する（仕様書 13）。
 */
export function PlaceholderPage({ def }: { def: PageDef }) {
  return (
    <section className="rounded-xl bg-slate-800 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-bold text-slate-100">{def.label}</h2>
        <span className="rounded bg-amber-900 px-1.5 py-0.5 text-[11px] text-amber-300">開発中</span>
        <span className="text-xs text-slate-400">{def.phase}</span>
      </div>
      <p className="mt-2 text-sm text-slate-300">{def.description}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-400">
        {def.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
