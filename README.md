# Global Investment Terminal（Us-macro-dashboard）

個人投資家向けの金融分析ターミナル。既存の単一 `index.html` ダッシュボードを、
機能を維持しながら React + Vite + TypeScript へ段階移行する。

## 現在の状態

- **Phase 0（監査）**: 完了。詳細は `docs/phase0-audit.md`
- **Phase 1（基盤）**: React + Vite + TypeScript + Tailwind、7画面ナビゲーション、
  共通APIクライアント（エンベロープ検証・タイムアウト・エラー分類）、
  `GET /api/health`、出典・更新日時・鮮度表示部品
- **Phase 2（既存機能移行）**: `GET /api/market`（ドル円=Frankfurter ECB参照レート、
  ドル広範指数・S&P500・VIX・HYスプレッド・日米金利差=FRED）と
  `GET /api/macro`（米金利日次、CPI/PCE/NFP/失業率/GDP等の月次）を実装し、
  Market Overview / Macro & Rates にカード・グラフ・指標メモを移行。
  カードには観測日・出典・鮮度を表示し、系列ごとの取得失敗は欠損として明示する。
  アラート・AI要約・予定・ニュース・更新状況は手入力項目のため移行先未定で、
  当面は既存ダッシュボード（legacy.html）を正とする
- **既存機能**: 移行完了まで `public/legacy.html`（旧 `index.html` の無変更コピー）で
  そのまま利用可能。新画面の未実装部分は「開発中」と明記し、架空データを表示しない
- Phase 3以降（市場データ拡張、定量分析、投資分析、ポートフォリオ）は未着手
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
にのみ設定し、リポジトリに含めない。Production / Preview 両方への設定が必要。

## 原則

- 既存機能を勝手に削除しない
- APIが取得できない場合に架空のデータを表示しない。古いデータを最新として表示しない
- データの出典・更新日時を必ず表示する
- 個人のポートフォリオ情報は端末内（IndexedDB）にのみ保存し、公開ファイルに置かない
