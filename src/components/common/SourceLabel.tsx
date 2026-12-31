import { formatJst } from '../../utils/time';

/** 出典と更新日時を必ず併記するための表示部品。 */
export function SourceLabel({ source, updatedAt }: { source: string; updatedAt: string }) {
  return (
    <p className="text-xs text-slate-400">
      出典: {source} ／ 取得: {formatJst(updatedAt)}（各カードの観測日がデータの基準日）
    </p>
  );
}
