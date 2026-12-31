# Apps Script 監査（Phase 0 補完）

2026-12-31に純也から共有されたApps Scriptコードに基づく。スプレッドシートID等の
識別子はこの文書には記載しない。FRED APIキーはコード内になく、
Script Properties（`FRED_API_KEY`）から読む方式で、これは正しい保管方法。

## 構成

- スプレッドシート8シート: Market / Rates / Macro / Report / Calendar / News / Status / Memo
- `doGet`: 全シートをJSON/JSONPで返す。認証チェックはコード内になく、
  アクセス制御はデプロイ設定のみに依存する
- `updateDailyMacro`: 日次トリガー想定。Market / Rates / Macroを自動更新
- `backfillMacroFrom2024` / `backfillFrom20260101`: 手動の一括補完
- Report（アラート・AI要約）/ Calendar（予定）/ News / Status には
  自動更新関数がなく、**手入力**で維持されている

## データ取得元（確定）

| 表示 | 取得元 | 系列ID等 | 頻度 |
|---|---|---|---|
| ドル円 | Frankfurter API（ECB参照レート） | USD/JPY latest | 営業日 |
| ドル指数 | FRED | DTWEXBGS（米ドル広範指数、ICE DXYではない） | 日次 |
| 日米金利差(10年) | FRED | DGS10 − IRLTLT01JPM156N | 米:日次 / 日:**月次** |
| S&P500 | FRED | SP500 | 日次 |
| VIX | FRED | VIXCLS | 日次 |
| HYスプレッド | FRED | BAMLH0A0HYM2 | 日次 |
| 米3ヶ月/2年/10年債 | FRED | DGS3MO / DGS2 / DGS10 | 日次 |
| FF実効金利 | FRED | DFF | 日次 |
| 長短金利差(10年-3M) | FRED | T10Y3M | 日次 |
| 実質金利(10年) | FRED | DFII10 | 日次 |
| CPI/コアCPI前年比 | FRED | CPIAUCSL / CPILFESL を自前で前年比計算 | 月次 |
| PCE/コアPCE前年比 | FRED | PCEPI / PCEPILFE を自前で前年比計算 | 月次 |
| NFP前月差 | FRED | PAYEMS の前月差 | 月次 |
| 失業率 | FRED | UNRATE | 月次 |
| 実質GDP成長率 | FRED | A191RL1Q225SBEA（前期比年率） | 四半期 |
| 新規失業保険申請 | FRED | ICSA の4週平均 | 週次 |
| 期待インフレ率(10年) | FRED | T10YIE（月末時点値） | 日次 |
| 平均時給前年比 | FRED | CES0500000003（units=pc1） | 月次 |

Macroシートは2024年1月以降の月次行のみ。前年比計算のため取得は2023年1月から。

## 見つかった問題・注意点

1. **日米金利差がほぼ月1回しか入らない**: 日本10年（IRLTLT01JPM156N）は月次系列
   （日付は月初）なのに、米国10年と同日付の値同士で差を計算している。
   最新日付が月初でない限り金利差は空欄になり、カードは過去の最後の値を
   表示し続ける。Phase 2では日本10年の日次取得（財務省の国債金利情報等）か、
   月次であることの明示が必要。
2. **「最終更新」がデータの更新時刻ではない**: `doGet` の `updated` は
   レスポンス生成時刻。データが古くても新しい時刻が表示される。
   Phase 2では系列ごとの観測日・取得時刻を表示する。
3. **予定の14日間フィルタがない**: Calendarシートの全行（過去分含む）を返し、
   フロントも絞り込んでいない。「今後の予定（14日間）」の表示と実態がずれる。
4. **前年比計算が位置依存**: 12行前との比較のため、月次データに欠損月があると
   ずれる。Phase 2では日付ベースで12か月前を引く。
5. **MacroのGDP・期待インフレ等は繰り越し表示**: 直近四半期値・月末値を
   月次行に入れる方式。観測期間の明示がないと月次データに見える。
6. **ドル円はECB参照レート**: リアルタイムFXではなく、Frankfurterの日次値。
   表示上その旨の明示が必要（仕様書4-3）。
7. 数値は全て文字列（表示値）で返り、小数2桁に丸められている。
8. Memoシートの系列一覧には、実際に使っている CPILFESL / PCEPI / DGS2 /
   DGS3MO / 日本10年 / ドル円の取得元が載っていない。

## Phase 2への移行方針

- 上表のFRED系列はそのままVercel Functionsから取得できる（系列ID確定済み）。
  `FRED_API_KEY` をVercel環境変数（Production/Preview両方）に設定する
- ドル円は当面Frankfurterを継続し「ECB参照レート（日次）」と明示する
- Report/Calendar/News/Statusの手入力運用は、移行先を決めるまで
  スプレッドシートを正とし、読み取り専用アダプタで併用するか、
  アプリ内入力（IndexedDB）に移すかをPhase 2開始時に決める
- AI要約・アラートは手入力であり、自動生成ではない。Phase 5の
  ルールベース分析で置換する
