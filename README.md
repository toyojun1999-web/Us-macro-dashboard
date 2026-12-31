# Global Investment Terminal（Us-macro-dashboard）

個人投資家向けの金融分析ターミナル。既存の単一 `index.html` ダッシュボードを、
機能を維持しながら React + Vite + TypeScript へ段階移行する。

## 現在の状態

- **Phase 0（監査）**: 完了。詳細は `docs/phase0-audit.md`
- **Phase 1（基盤）**: React + Vite + TypeScript + Tailwind、7画面ナビゲーション、
  共通APIクライアント（エンベロープ検証・タイムアウト・エラー分類）、
  `GET /api/health`、出典・更新日時・鮮度表示部品
- **既存機能**: 移行完了まで `public/legacy.html`（旧 `index.html` の無変更コピー）で
  そのまま利用可能。新画面の未実装部分は「開発中」と明記し、架空データを表示しない
- Phase 2以降（既存機能移行、市場データ拡張、定量分析、投資分析、ポートフォリオ）は未着手
- Vercelプロジェクト `us-macro-dashboard` をこのリポジトリに連携済み（本番ブランチ: main）

## 開発

```bash
npm install
npm run dev      # 開発サーバー（/api は動作しない。Vercel環境で確認）
npm test         # ユニットテスト
npm run build    # 型チェック + ビルド
```

## 環境変数

`.env.example` を参照。`FRED_API_KEY` はサーバー側（Vercel環境変数 / GitHub Secrets）
にのみ設定し、リポジトリに含めない。Phase 2でFRED取得を実装する際に必要になる。

## 原則

- 既存機能を勝手に削除しない
- APIが取得できない場合に架空のデータを表示しない。古いデータを最新として表示しない
- データの出典・更新日時を必ず表示する
- 個人のポートフォリオ情報は端末内（IndexedDB）にのみ保存し、公開ファイルに置かない
