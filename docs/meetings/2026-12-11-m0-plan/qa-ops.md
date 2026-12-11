# 意見書：品質・アクセシビリティ・運用担当（M0 実装計画）

- 日付：2026-12-11
- 前提：`requirements.md` v0.3、`00-context.md`、要件会議の `r1-qa-ops.md` / `r2-qa-ops.md`（そこで決まった「レンダラー単位の既定検査」「代表サンプルの基準画像」「posterAt で静止画」はそのまま引き継ぐ）
- 方針：**M0 は「空のサイトでも壊れたら止まる門」を先に作る**。検査は件数が増えても書き足さずに済む形（ビルド結果やデータから自動で列挙）にする

---

## 1. CI（GitHub Actions）の構成

### 1.1 ジョブ

```
PR / main への push
 ├─ static   : biome ci → astro check（型）→ vitest run          … 約1.5分
 ├─ build    : astro build（base=/dev-base/）→ 予算検査 → dist を artifact に … 約1分
 │              （static と並列）
 ├─ e2e      : needs build。dist を静的配信し Playwright（Chromium）  … 約2〜3分
 │              smoke・axe（明暗）・キーボード・reduced-motion・すべて停止・外部通信なし・JS無効
 ├─ xbrowser : needs build。Firefox / WebKit の matrix。@xbrowser タグのテストだけ … 約2分
 └─ deploy   : needs [static, e2e, xbrowser]。main のときだけ。actions/deploy-pages
```

- 目安：**PR で合計 5〜6 分以内**。各ジョブに `timeout-minutes: 10`。超えたら分割（Playwright の shard）を検討
- `concurrency: ${{ github.workflow }}-${{ github.ref }}`、PR は `cancel-in-progress: true`（deploy は false）
- 必須チェック（ブランチ保護）：static / build / e2e / xbrowser。main への直接 push は禁止（承認は PR、§12 Q8）
- E2E は **本番と同じ base パス（/dev-base/）でビルドした dist** に対して行う（Pages のパス違いを本番前に捕まえる）

### 1.2 キャッシュ
| 対象 | 方法 |
|---|---|
| pnpm ストア | `pnpm/action-setup` ＋ `actions/setup-node`（`cache: pnpm`）。`pnpm install --frozen-lockfile` |
| Playwright ブラウザ | `~/.cache/ms-playwright` を **Playwright のバージョン**をキーにキャッシュ。ヒット時も `install-deps` だけ実行 |
| Astro | M0 は不要。M2 で画像・Shiki のビルド時間が伸びたら `node_modules/.astro` を検討 |

- Node は `package.json` の `engines`（24）と `packageManager`（pnpm の版）で固定。Actions は版タグ固定、Dependabot（npm・actions、週1、まとめて1PR）

### 1.3 ブラウザの範囲（M0）
- **PR の主な E2E は Chromium のみ**（速さ優先）
- ただし M0 の完了条件「Declarative Shadow DOM と一括停止の3ブラウザ確認」は自動化する：`@xbrowser` タグのテスト（数本）を **Firefox・WebKit でも毎 PR 実行**。M0 は本数が少なく1〜2分で済むため
- M2 以降：xbrowser は「`src/runtime/`・共通 CSS・描画方式を変えた PR」（paths フィルタ）と main への push、週1の定期実行に絞る
- WebKit は実機 Safari・iOS Safari と同一ではない。**段階の終わりに実機確認のチェック表**（iOS Safari・Android Chrome）を人が埋める
- 見た目の比較（スクリーンショット）は M0 では入れない。M2 で入れるときに Playwright 公式 Docker イメージ（版固定）上に移す

### 1.4 失敗時
- `trace: 'on-first-retry'`、`retries: 1`、`failOnFlakyTests: true`（再試行で通っても「不安定」として落とし、放置させない）
- 失敗時のみ Playwright レポートを artifact に保存（7日）

---

## 2. テスト

### 2.1 M0 で入れる（最小限で価値のあるもの）
| # | テスト | 種類 | 理由 |
|---|---|---|---|
| 1 | 全ページの axe（WCAG 2.2 AA のタグ、`wcag22aa` 含む）× 明暗 | Playwright | **dist の HTML を列挙して自動生成**。ページが増えてもテストを書き足さない |
| 2 | smoke：全ページ 200、`lang="ja"`、title あり、コンソールエラー0 | Playwright | 同上の列挙を共有 |
| 3 | 外部通信なし：同一オリジン以外へのリクエストを `page.route` で検出したら失敗。CSP の meta があること | Playwright | プライバシー要件と §10.4 を最初から固定 |
| 4 | キーボード：スキップリンク、Tab でフォーカスが見える・固定ヘッダーに隠れない（2.4.11） | Playwright | 演出を足す前に基準を作る |
| 5 | reduced-motion：`emulateMedia({reducedMotion:'reduce'})` で読み込み後に**実行中のアニメーション0**（document と全 shadowRoot の `getAnimations()` を集計） | Playwright | §5.2・§9.1 |
| 6 | すべて停止：押すと実行中0、再読み込み後も停止のまま（保存）、全ページの最初の画面内にボタンがある | Playwright | 2.2.2。M0 の完了条件 |
| 7 | DSD の隔離（`@xbrowser`）：検査用ページで、衝突する CSS を持つ2要素が互いに・サイトに影響しない／`shadowRoot.getAnimations()` が取れる／`:host([data-paused])` で止まる／JS で後から差し込んだ要素（`setHTMLUnsafe`）も隔離される | Playwright 3ブラウザ | r2 で挙げた条件。ここで不可ならM1前に設計を変える |
| 8 | JS 無効でも全ページが読める（本文・リンクが出る） | Playwright | §10.1「JS なしでも全件を閲覧」 |
| 9 | 予算検査：ページごとの JS（gzip）≤15KB、`dist` にラスター画像なし（favicon・OGP は許可リスト） | build ジョブのスクリプト | 演出が増えても予算を超えた時点で止まる |
| 10 | Vitest：UI 文言ファイルのキー漏れ（未定義・未使用）、予算検査スクリプト自体のテスト | Vitest | Vitest の土台を動かす意味も兼ねる |

- 検査用ページ（DSD・性能の試験台）は `src/pages/_test/` に置き、**テスト用ビルドだけで出力**（本番の dist には含めない。build ジョブで含まれていないことも検査）

### 2.2 M1 で足す（契約テスト：分類を足すとテストが増える）
- **仕組み**：テストファイルの読み込み時に `catalog/categories/*/category.json` を glob で列挙し、`describe.each`（Vitest）／ループでの `test()` 生成（Playwright）。検査の中身は**描画方式ごとの既定**（r2 の表）＋ `category.json` の `checks` で上書き
- Vitest（データの契約）
  - Zod スキーマ合格、描画方式が6種のどれか、`media` が大分類の範囲内
  - 分類フォルダに `category.json`・見本1件が揃っている（欠けたら失敗）
  - ID・番号の重複なし、**永久欠番**：`catalog/ids.lock`（発行済みID一覧）と照合し、消えた・番号が変わったら失敗（廃止は `status` で）
  - 動きの要素は `trigger`・`posterAt` 必須。CSS から取り出した属性（時間・プロパティ・繰り返し）と手入力値が食い違えば失敗
  - 点滅の静的検査（§5）、許可リスト検査器＋`fixtures/malicious/`（悪意あるサンプル集）
  - 計算：コントラスト（v0.1 の既知値 3.94・1.88・4.37・2.14・1.17 を期待値に）、単位換算（pt・mm・Q・歯）と丸め
- Playwright（ページの契約）：分類ごとにページがある、表示件数＝データ件数、その分類ページの axe（1.の列挙に自然に入る）

---

## 3. Biome・TypeScript・コミット前チェック

- **Biome**：`biome.json` は `recommended` ＋ formatter 有効（2スペース、行幅100）。CI は `biome ci`（書き換えない）
  - 追加で error：`noExplicitAny`、`noConsole`（`src/` のみ）、`useImportType`、a11y グループ全部
  - `catalog/**/*.json` も整形対象（自動追加 PR の差分を安定させる）
  - `.astro` は Biome の対応が部分的なので、テンプレート部分は `astro check` と axe で補う
- **TypeScript**：`astro/tsconfigs/strictest` を継承（`noUncheckedIndexedAccess`・`exactOptionalPropertyTypes` を含む）＋ `verbatimModuleSyntax`。型検査は `astro check`（.astro と .ts を一度に）
- **コミット前チェックは入れない**。理由：CI が唯一の門で十分（一人＋エージェント運用、フックは迂回や環境差で効かないことがある）。代わりに `pnpm check`（`biome check --write` → `astro check` → `vitest run`）を用意し、エージェントの作業手順に「PR 前に `pnpm check`」と書く
- CODEOWNERS：許可リスト・`review/policy.md`・`docs/adr/`・`.github/` は依頼者の承認必須

---

## 4. ADR

### 4.1 書式（`docs/adr/NNNN-英小文字-ハイフン.md`）
```markdown
# ADR-0001：<決定を1文で>
- 状態：提案 / 承認 / 置き換え（→ ADR-NNNN）/ 廃止
- 日付：YYYY-MM-DD　承認：依頼者（PR #NN）
- 関連：requirements §x.x、docs/meetings/<日付-議題>/

## 背景（なぜ今決めるか。3〜5行）
## 決定（箇条書き。守る数値を含める）
## 検討した選択肢（各1〜2行。採らなかった理由）
## 結果（良くなること／悪くなること・制約）
## 検査（この決定を CI のどの検査で守るか。無ければ「人が確認」と書く）
```
- 承認後は書き換えない（変えるときは新しい ADR で「置き換え」）。1件1ページ以内
- 「検査」欄を必須にするのが本案の要点：決定が CI で守られているかを ADR から辿れるようにする
- 一覧は `docs/adr/README.md`（番号・題・状態の表）

### 4.2 M0 で書く ADR
| 番号 | 題 | 主な検査 |
|---|---|---|
| 0001 | 静的サイト＋Astro、状態の多い画面だけ Preact | JS 予算検査 |
| 0002 | 分類のデータ化と描画方式6種（描画方式の新設は ADR 必須） | 契約テスト |
| 0003 | 要素の隔離：Declarative Shadow DOM＋許可リスト＋CSP | DSD テスト、許可リスト検査器 |
| 0004 | 探し方は客観属性と番号だけ（形容詞を持たない） | vocab.json 以外の語の検査（M1） |
| 0005 | 要素ID・番号の永久欠番 | ids.lock 照合 |
| 0006 | CMYK は自動計算しない（人が確認した値のみ、無ければ「未確認」） | スキーマ（変換条件の必須） |
| 0007 | フォントは同梱できるもの（OFL 等）だけ、ライセンス項目必須 | スキーマ、1年超で警告 |
| 0008 | 動きの一覧：画面内自動再生＋すべて停止＋reduce 時停止＋同時12件、点滅禁止 | §5 の検査 |
| 0009 | 公開は GitHub Pages、承認は PR | ブランチ保護 |
| 0010 | テスト戦略：契約から生成、見た目比較は代表サンプル＋変更時全件 | — |
| 0011 | サイト自体の演出の範囲と予算（§9.1。この会議の決定） | §6 の検査 |

- 後で書く：トークン（段階名共通・値は媒体別）＝M1、定義書作成の一本化＝M3、自動追加の権限境界＝M5 の前

---

## 5. 動きの細分化（約100〜190件）への検査：入れる段階

| 検査 | M1 | M2 | M4 |
|---|---|---|---|
| **点滅** | **静的検査（必須）**：keyframes から opacity・色の明度・表示の切替の「反転回数／1周期の時間」を計算し、1要素あたり 1秒に3回超で失敗。`steps()`・`alternate`・子要素のずらしも考慮。最悪値の 1x で判定（速度切替は遅くする方向のみ） | **動的検査（必須）**：Web Animations API で一時停止し 10ms 刻みで `currentTime` を進め、計算後のスタイル（opacity・色）から相対輝度の変化（10%以上）を数える。サイト自体の CSS にも適用 | 判断が微妙なものだけ画像（フレーム）で確認 |
| **性能（同時再生）** | 属性取り出しの時に「合成されないプロパティ」（width・box-shadow・background-position・filter 等）に印。警告のみ | **必須**：①スクロール位置を数か所変え、実行中のアニメーション数 ≤12（全 shadowRoot を集計）②Chromium で CPU 4倍遅延時の長いフレームの割合 ≤ 閾値 ③1ページの DOM ノード数の上限（M0 の試験台の実測で決める） | 件数増に合わせ閾値を見直し |
| **見た目の重複** | 属性の距離（同じプロパティ集合・時間差±10%・イージング曲線の制御点の差・繰り返し）で近いものを**警告**（人が足す要素は止めない） | — | 5時点（posterAt 方式の 0/25/50/75/100%）の画像差分を CI 内で生成して比較（Docker 上、要素のハッシュでキャッシュ）。人の要素は警告、自動追加（M5）は失敗 |

- **M0 でやること**：性能の試験台ページ（ダミーの CSS アニメーション200件、合成される／されないプロパティを混ぜる）で、同時再生数ごとのフレーム時間を Chromium で測り、結果をジョブのサマリーに出す（失敗にはしない）。ここで「12件」が妥当かを M2 前に確かめる
- 画面外は `content-visibility: auto`＋IntersectionObserver で再生しない、を M2 の E2E で確認（画面外の要素の `playState` が running でない）

---

## 6. サイト自体の演出（§9.1）とアクセシビリティ・性能の両立：検査項目

| # | 検査 | 方法 | 段階 |
|---|---|---|---|
| 1 | reduce 時、サイトの演出も含めて実行中アニメーション0 | 2.1 #5 をそのまま全ページに | M0 |
| 2 | reduce 時、ページ移動で View Transitions のアニメーションが走らない | 移動中の `document.getAnimations()` のうち `::view-transition` のものが0 | M0（VT 導入時） |
| 3 | すべて停止で演出も止まる（トップの「動く見本帳」含む）。停止中は VT も省く | 2.1 #6 に含める | M0 |
| 4 | View Transitions 非対応ブラウザで移動が壊れない | xbrowser（Firefox）でエラー0・移動できる | M0 |
| 5 | 演出の点滅 | 5 の点滅検査を `src/styles` にも適用 | M1（静的）／M2（動的） |
| 6 | 動く背景の上の文字のコントラスト | 演出を 0/50/100% で止めて axe の color-contrast を実行 | M2 |
| 7 | 装飾の絵・SVG は `aria-hidden`、意味を動きだけで伝えない | axe＋見出しの絵に代替不要であることをコンポーネント側で固定 | M2 |
| 8 | 演出のアニメーションは transform・opacity のみ | サイト CSS の keyframes を静的検査（違反は失敗。例外は ADR-0011 に列挙） | M1 |
| 9 | トップの演出も同時再生上限12件に数える（見本と同じ再生制御を使う） | 5 の同時再生検査をトップにも | M2 |
| 10 | JS 予算 15KB（gzip）、ラスター画像なし | 2.1 #9 | M0 |
| 11 | CSS 予算：共通 CSS（演出込み）gzip 20KB 以下（**提案値**。技術担当と調整） | build ジョブ | M0 |
| 12 | LCP ≤2.5秒、CLS ≤0.1、TBT ≤200ms（INP の代わりの目安） | Lighthouse CI（モバイル相当、3回の中央値）。対象：トップ・動きの分類一覧・詳細・プレビュー | M0 は計測のみ（警告）、M2 から必須 |
| 13 | INP の実測 | Playwright でお気に入り・コピー・停止ボタン押下から次の描画までの時間 ≤200ms（Chromium、CPU 4倍遅延） | M2 |
| 14 | ボタンの大きさ 24px 以上（2.5.8）、フォーカスが演出や固定ヘッダーに隠れない（2.4.11） | axe の target-size、2.1 #4 | M0 |

---

## 7. M0 の完了条件（品質担当から）
- main への PR で static・build・e2e・xbrowser が通り、Pages に自動で公開される
- 空のサイトで 2.1 の #1〜#10 が通る。DSD の隔離・一括停止が3ブラウザで確認済み（不可の項目があれば M1 前に ADR-0003 を見直す）
- 性能の試験台の計測結果が出ている（同時再生上限の根拠）
- ADR 0001〜0011 が PR で承認済み

## 8. 他担当への確認
- 技術：検査用ページを本番 dist から外す方法（環境変数で `_test/` を出し分け）でよいか。DOM ノード数の上限値
- デザイン：トップの「動く見本帳」は見本と同じ再生制御（上限12件・すべて停止）に乗せる前提でよいか。CSS 予算 20KB の妥当性
