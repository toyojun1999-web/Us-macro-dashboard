# Phase 0：既存コード監査結果

監査日: 2026-12-31
対象: `toyojun1999-web/Us-macro-dashboard`（main、最新コミット `5e1fe53`、2026-12-21）

## 1. 現在のディレクトリ構成

リポジトリには **`index.html` 1ファイルのみ**（15,501バイト、334行）が存在する。

- `package.json` / ビルド設定 / テスト / `.gitignore` / README: なし
- Vercelプロジェクト: このリポジトリに連携されたものは**まだ存在しない**
  （連携済みは photo-share-app / keiba-dashboard / weather-outfit-app の3件のみ）
- GitHub Actions: なし

## 2. 使用技術

- 素のHTML + インラインCSS（ダークテーマ、レスポンシブグリッド）+ 素のJavaScript
- Chart.js（jsDelivr CDN、バージョン未固定）
- データ取得: Google Apps Script ウェブアプリへの **JSONP**（30秒タイムアウト付き）
- フレームワーク・ビルド・型付けなし

## 3. 現在動作している機能（コードから確認）

ヘッダー（最終更新表示・再読み込みボタン）、アラート表示、エラー表示に加え:

| 区分 | 内容 |
|---|---|
| カード: マーケット | ドル円、ドル指数（DTWEXBGS ※下記注意）、S&P500、VIX、HYスプレッド、日米金利差(10年)。前回比（%またはbp）付き |
| カード: 金利 | FF実効金利、米2年債、米10年債、長短金利差(10年-3M)、実質金利(10年)。前回比bp付き |
| カード: 景気・インフレ | CPI前年比、コアPCE前年比、NFP前月差、失業率、実質GDP成長率、新規失業保険申請(4週平均)、期待インフレ率(10年)、平均時給前年比。対象月表示付き |
| 今後の予定（14日間） | Calendarシート由来。「明日」タグ、重要度、メモ |
| AI要約 | reportシートに値がある場合のみ表示 |
| グラフ10枚 | 米金利（3M/2年/10年/FF）、長短金利差＋実質金利、日米金利差＋ドル円、ドル広範指数、S&P500＋VIX、HYスプレッド、CPI/PCE前年比、期待インフレ＋平均時給、NFP＋失業率、新規失業保険＋実質GDP |
| 指標メモ（FRED） | Memoシートの表表示 |
| ニュース | 分類タグ、見出しリンク、日時 |
| データ更新状況 | 項目・最新・状態（確定/最新発表値/参考は緑、それ以外は黄）の表 |

良い点（移行時に維持する）:

- HTMLエスケープ（`esc`）が全表示箇所に適用されている
- 日付順ソート、列名の別名対応（ドル指数の表記ゆれ吸収）、欠損値の除外
- データなしグラフの明示、タイムアウト・エラー時のメッセージ表示
- 月次カードに対象月を表示している

## 4. 現在のAPI・データ取得元

- **唯一の取得元は Google Apps Script**（`script.google.com/macros/s/.../exec?api=1&callback=...`）。
  スプレッドシートのシート（market / rates / macro / report / news / status / memo / events）を
  JSONPで返す構成と推定される。Apps Script側のコードはリポジトリに**存在しない**ため、
  取得元API（FRED等）・更新頻度・AI要約の生成方法はコードからは確認できない。
- 2026-12-31に未認証でこのURLへアクセスしたところ、Googleのサインイン画面へ
  リダイレクトされた。つまり「全員」公開ではなく、ログイン状態に依存している可能性がある。
  純也のブラウザ（ログイン済み）では表示できていても、未ログイン環境・Vercel上の
  サーバー側取得ではそのまま使えない。**要確認事項**。
- 仕様書にある「localStorageアクセスキー方式」は現行コードには**存在しない**
  （認証なし。Apps Script側の公開設定だけが実質のアクセス制御）。

## 5. セキュリティ上の問題

1. **Apps ScriptのデプロイURLが公開リポジトリに平文で記載**されている。
   URLを知る者は誰でも同じデータを取得できる（データ自体は公開市場データが中心と
   推定されるが、シート内容次第では非公開情報も含まれうる）。移行後はサーバー側
   環境変数に移し、URLの再発行（新デプロイ）も検討する。
2. **JSONPは任意コード実行と同義**。Apps Script側が侵害・改変されると、
   ページ上で任意のJavaScriptが実行される。移行後は通常のJSON取得（fetch）に置換する。
3. **Chart.jsのバージョン未固定・SRIなし**。CDN側の変更で挙動が変わりうる。
   移行後はnpm依存として固定する。
4. ニュースリンクの `href` にスキーム検証がない（`javascript:` 等の混入を防げない）。
   エスケープはされているが、移行時に `https:` のみ許可する検証を追加する。
5. `<base target="_blank">` により全リンクが新規タブで開く（`rel="noopener"` なし）。
6. APIキー類の平文記載は確認されなかった（FREDキーはApps Script側にあると推定）。

## 6. 既存機能の移行方法（対応表）

| 既存機能 | 移行先 | Phase |
|---|---|---|
| マーケット/金利カード、S&P500・VIX・HY・ドル円グラフ | 01 Market Overview | 2〜3 |
| 金利カード・グラフ、CPI/PCE/NFP/失業率/GDPカード・グラフ、指標メモ | 02 Macro & Rates | 2 |
| 今後の予定（14日間） | 02 Macro & Rates（イベント） | 2 |
| ニュース | 05 News & Intelligence | 2 |
| アラート、AI要約 | 01 / 05（ルールベース分析に置換、FACT/INFERENCE分離） | 2 / 5 |
| データ更新状況 | 全画面共通の出典・更新日時・鮮度表示に分散 | 1〜2 |
| Apps Script JSONP | Vercel Functions（`/api/*`）+ FRED等の一次取得に置換。移行期間はアダプタ経由で併用可 | 2 |

移行完了まで、旧 `index.html` は `public/legacy.html` として無変更で残し、
新画面からリンクする。mainへのマージは純也がPreviewを確認してから行う。

## 7. 新規追加が必要なファイル（Phase 1で追加済み）

`package.json`、`vite.config.ts`、`tsconfig.json`、`tailwind.config.js`、
`postcss.config.js`、`vercel.json`、`.gitignore`、`.env.example`、`README.md`、
`src/`（app / components / pages / services / stores / types / utils / constants / styles）、
`api/health.ts`、`tests/`、`public/`（favicon / manifest / legacy.html）、本監査書。

## 8. 既存ファイルの変更が必要な箇所

- `index.html`: Viteのエントリに置換（旧内容は `public/legacy.html` に保存済み）。
  これが既存ファイルへの唯一の変更で、mainでは未実施（ブランチ上のみ）。

## 9. 移行に伴うリスク

1. **Apps Script側の仕様が不明**（シート構成・更新処理・AI要約の生成元）。
   Phase 2でFRED等の一次取得に置換する際、系列IDの対応付けを実データで検証する必要がある。
   特に「ドル指数」は表示上DTWEXBGS（米ドル広範指数）であり、ICE DXYとは別物。
   新画面でも混同せず、DXYが取れない場合は代替をDXYと偽らない（仕様書4-3）。
2. Apps Scriptの公開設定次第では、現行表示自体が未ログイン環境で壊れている可能性がある。
3. Vercelプロジェクトが未作成のため、Preview/本番の初回セットアップが必要。
   環境変数（Phase 2以降の `FRED_API_KEY`）は Production / Preview 両方への設定が必要。
4. 仕様書の技術スタックのうち Lightweight Charts / Plotly / Python分析は、
   使うPhase（3〜5）で導入する。未使用依存を先に入れるとバンドルと脆弱性面が増えるため。
5. GitHub Actionsによるデータ自動更新（仕様書6）は、公開リポジトリへの定期コミットを
   伴うため、Phase 2でデータ取得方式を確定してから設計する。

## 10. Phase 1の実装計画（実施済み）

- React + Vite + TypeScript + Tailwind CSS（ダークテーマ、日本語、JST表示）
- 7画面ナビゲーション（PCサイドバー / モバイル下部ナビ）。未実装画面は「開発中」と明記
- 共通APIクライアント: エンベロープ（success/data/source/updatedAt/error）検証、
  タイムアウト、エラー分類（http/network/timeout/invalid_response/api_error）
- 統一データ型 `DataPoint`（source/symbol/value/unit/timestamp/fetchedAt/frequency/
  delayStatus/qualityStatus）、鮮度判定（頻度別しきい値）、出典・更新日時表示部品
- `GET /api/health`（Vercel Function）
- Zustand（画面状態）、TanStack Query（取得状態）、date-fns（導入のみ、Phase 2で使用）
- ユニットテスト（APIクライアント、鮮度判定、JST変換）と型チェック付きビルド
- 既存機能は `public/legacy.html` で無変更のまま利用可能
