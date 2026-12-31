export function FailuresNote({ failures }: { failures: { symbol: string; error: string }[] }) {
  if (failures.length === 0) return null;
  return (
    <div className="rounded-lg border border-amber-700 bg-amber-950 p-3 text-sm text-amber-200" role="alert">
      一部の系列を取得できませんでした（欠損として扱います）:{' '}
      {failures.map((f) => `${f.symbol}（${f.error}）`).join('、')}
    </div>
  );
}
