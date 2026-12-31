import { PAGES } from '../../constants/pages';
import { useUiStore } from '../../stores/uiStore';

const SHORT: Record<string, string> = {
  overview: 'Overview',
  macro: 'Macro',
  assets: 'Assets',
  equity: 'Equity',
  news: 'News',
  quant: 'Quant',
  portfolio: 'Portfolio',
};

export function MobileNavigation() {
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  return (
    <nav
      aria-label="主要画面（モバイル）"
      className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-slate-700 bg-slate-900 md:hidden"
    >
      {PAGES.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => setPage(p.id)}
          aria-current={page === p.id ? 'page' : undefined}
          className={`flex-1 whitespace-nowrap px-2 py-3 text-xs ${
            page === p.id ? 'bg-sky-900 text-sky-100' : 'text-slate-300'
          }`}
        >
          {SHORT[p.id] ?? p.label}
        </button>
      ))}
    </nav>
  );
}
