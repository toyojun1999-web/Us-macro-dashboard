export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-lg border border-amber-700 bg-amber-950 p-4 text-sm text-amber-200" role="alert">
      <p>⚠ {message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded bg-slate-700 px-3 py-1 text-xs text-slate-100 hover:bg-slate-600"
        >
          再試行
        </button>
      )}
    </div>
  );
}
