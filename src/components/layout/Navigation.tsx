import { PAGES } from '../../constants/pages';
import { useUiStore } from '../../stores/uiStore';

export function Navigation() {
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  return (
    <nav aria-label="主要画面" className="hidden w-56 shrink-0 flex-col gap-1 p-3 md:flex">
      {PAGES.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => setPage(p.id)}
          aria-current={page === p.id ? 'page' : undefined}
          className={`rounded-lg px-3 py-2 text-left text-sm ${
            page === p.id ? 'bg-sky-900 text-sky-100' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          {p.label}
        </button>
      ))}
      <a
        href="/legacy.html"
        className="mt-3 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
      >
        既存ダッシュボード（移行前）
      </a>
    </nav>
  );
}
