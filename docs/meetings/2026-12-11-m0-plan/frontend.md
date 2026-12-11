# フロントエンド設計担当：M0・M1 実装計画（2026-12-11）

前提：requirements v0.3、試作 `docs/prototype/index.html`。実装はまだしない（計画のみ）。

---

## 1. タスク分解（1タスク＝1 PR）

### M0 土台（完了条件：空のサイトが CI を通って公開される）

| # | PR | 内容 | 完了条件 |
|---|---|---|---|
| M0-01 | 雛形 | `package.json`（`packageManager: pnpm@…`、`engines.node: ">=24"`）、`.nvmrc`（24）、`tsconfig.json`（`astro/tsconfigs/strictest`）、`biome.json`、`.editorconfig`、`.gitignore` | `pnpm i && pnpm lint && pnpm typecheck` が通る |
| M0-02 | Astro 最小サイト | `astro.config.ts`（`site`・`base`・`trailingSlash: "always"`、`output: "static"`）、BaseLayout、空のトップと 404。内部リンクは必ず `import.meta.env.BASE_URL` 経由の `url()` ヘルパーで作る | `pnpm build && pnpm preview` で `/dev-base/` 以下が全部たどれる |
| M0-03 | Vitest | `vitest.config.ts`（`getViteConfig` で Astro の設定を共有）、サンプルテスト1本 | `pnpm test` が通る |
| M0-04 | Playwright＋axe | projects＝chromium／firefox／webkit＋スマホ幅1種。トップの表示・axe 違反0（明暗の2モード）のスモークテスト | ローカルで3ブラウザとも緑 |
| M0-05 | CI | GitHub Actions：lint → typecheck（`astro check`）→ unit → build → e2e（3ブラウザ）→ JS 予算チェック（§6）。`pnpm/action-setup`＋`actions/setup-node`（24、pnpm キャッシュ）、Playwright のブラウザもキャッシュ | PR で全ジョブ緑。main を必須チェックで保護 |
| M0-06 | 公開 | §5 の方式で main への push 時に公開 | 公開 URL で空のサイトが開く |
| M0-07 | **DSD と一括停止の検証** | `src/pages/lab/isolation.astro`（本番では noindex。後で消す）に CSS アニメの見本3件を DSD で出し、停止・画面外停止・速度・reduced-motion を確認する e2e | 3ブラウザで「影の根ができる／外の CSS が漏れない・中の CSS が外に出ない／停止で `animation-play-state: paused` になる」を e2e で確認。ADR-0001 に記録 |
| M0-08 | サイトの骨格 | サイト用トークン（`src/styles/tokens.css`、色・書体はデザイン担当案を反映）、上部バー（すべて停止・速度・媒体切替の置き場）、左ツリーの枠、CSP の meta、フォントの自前配信（試作の Google Fonts は使わない。§9.2 外部送信なし） | axe 違反0、外部へのリクエスト0（e2e で `page.on("request")` を検査） |
| M0-09 | 演出の土台 | View Transitions（CSS のみ）、`--site-motion-*` トークン、reduced-motion とすべて停止がサイト演出にも効く仕組み（§6） | reduced-motion／停止時に演出が止まることを e2e で確認 |

順序：01 → 02 → 03・04（並行可）→ 05 → 06 → 07 → 08 → 09。07 は M1 の描画の前提なので M0 で必ず終える。

### M1 データと計算（完了条件：分類定義を1つ足すとページとテストが増える）

| # | PR | 内容 | 完了条件 |
|---|---|---|---|
| M1-01 | スキーマ | `src/schema/` に groups／vocab／category／item（共通部）／描画方式ごとの params の Zod スキーマ。`z.toJSONSchema()` で `catalog/_schema/*.json` を生成し、JSON 側に `$schema` を書いてエディタ補完を効かせる | スキーマの単体テスト（正例・負例）が通る |
| M1-02 | 読み込み | `src/content.config.ts`＋自作ローダー（§3）。`groups.json`・`vocab.json`・サンプル分類1つ（カラー）を置く。横断検査 `validateCatalog()`（ID＝フォルダ名、番号の重複なし・永久欠番、媒体が分類の範囲内、vocab にない語の禁止、近い分類の参照先が存在） | 壊れたデータで `pnpm build` と `pnpm test` が両方落ちる |
| M1-03 | ページ生成 | `/[group]/[category]/`・`/[group]/[category]/[no]/` を `getStaticPaths` で生成。ツリーとパンくずもデータから生成 | `category.json` を1つ足すとページが増える |
| M1-04 | 色計算 | `src/lib/color/`：culori で解析・OKLCH・sRGB 外判定、WCAG 2.2 コントラストは自前、明度だけ動かす補正案 | v0.1 の既知値（3.94／1.88／4.37／2.14／1.17）を含むテストが通る |
| M1-05 | 単位計算 | `src/lib/units/`：px・mm・pt・Q・歯の換算と丸め規則 | 境界値テストが通る |
| M1-06 | 隔離枠と描画方式の骨組み | `ItemFrame.astro`（DSD）、描画方式レジストリ、6種の描画コンポーネント（範囲は §4） | 各描画方式で見本1件がページに出る |
| M1-07 | 許可リスト検査器（初版） | `src/lib/sanitize/`：css-tree で CSS を、parse5 で HTML を走査。JS・外部 URL・`@import`・`url()`（data: の SVG は後で判断）禁止、`:host` の使い方制限。`test/fixtures/malicious/` に悪意サンプル集 | 悪意サンプルが全件不合格、正規の見本が全件合格 |
| M1-08 | 再生制御 | `src/scripts/playback.ts`（§4.3）。M0-07 の検証コードを本番用に | 画面内だけ再生・停止の保存・速度・reduced-motion の e2e が通る |
| M1-09 | テストの自動生成 | Vitest：`describe.each(全分類)`×`it.each(全要素)` で形・許可リスト・属性取り出し。Playwright：全分類ページのスモーク＋axe。分類の必須項目（定義文・描画方式・見本1件）欠けで CI を止める | サンプル分類をもう1つ（例：角丸）足すとテスト件数が増えることを PR で示す |
| M1-10 | 属性の自動取り出し（初版） | 色（色相・L・C・コントラスト）、数値段階（値）、動き（時間 ms・変化するプロパティ・繰り返し）を params／CSS から抽出 | 抽出のテストが通る |

順序：01 → 02 → 03 → (04・05・07 並行) → 06 → 08 → 10 → 09（最後に「足すと増える」を実証）。

---

## 2. 依存パッケージ（2026-12-11 に `npm view` で確認）

| パッケージ | 最新版 | 採用する指定 | 備考 |
|---|---|---|---|
| astro | 7.5.0 | `^7.5.0` | `engines.node >=22.23.4`。同梱 vite ^8.4.1、zod ^4.6.7、shiki ^4.6.0 |
| @astrojs/preact | 6.1.7 | `^6.1.7` | peer：preact ^10.6.5 \|\| ^11 |
| preact | 11.3.0 | `^11.3.0` | M2.5 から使う。M0 で入れるのは統合だけ（入れるのは M2.5 でもよい） |
| @preact/signals | 2.12.0 | `^2.12.0` | M2.5 から |
| zod | 4.6.7 | **入れない**。`astro/zod` から import | Astro 同梱と二重化・版ずれを避ける。Vitest からも `astro/zod` で読める |
| culori | 4.0.2 | `^4.0.2`（＋@types/culori 4.0.1） | `culori/fn` の tree-shake 版を使い、クライアントには載せない |
| shiki | 4.6.1 | `^4.6.1` | ビルド時のみ。Astro 同梱と同じ major |
| @biomejs/biome | 2.6.10 | `2.6.10`（固定） | 版でルールが変わるので固定 |
| vitest | 5.1.2 | `^5.1.2` | peer vite ^6.4 \|\| ^7 \|\| ^8（Astro の vite 8 と合う） |
| @playwright/test | 1.66.0 | `1.66.0`（固定） | ブラウザ版と対応するので固定 |
| @axe-core/playwright | 4.14.1 | `^4.14.1` | |
| typescript | 7.0.2（latest） | **`~6.0.3`** | `@astrojs/check` 0.9.12 の peer が `^5 \|\| ^6` のため 7 は保留。check が 7 に対応したら上げる |
| @astrojs/check | 0.9.12 | `^0.9.12` | `astro check` 用 |
| css-tree | 3.2.1 | `^3.2.1`（＋@types/css-tree 3.2.0） | 許可リスト検査器 |
| parse5 | 8.1.1 | `^8.1.1` | 同上（HTML） |
| pnpm | 12.29.0（latest） | `packageManager` で固定 | 作業環境は 10.28.0。どちらにするかは M0-01 で決める（CI と手元を同じにすることが条件） |

- Node：v24 前提。**この作業環境は v22.23.5** なので、M0-01 で `.nvmrc` を置き、CI は 24 で回す
- 入れないもの：UI ライブラリ、CSS フレームワーク、アニメーションライブラリ、ルーター（§6 の JS 予算のため）

---

## 3. ディレクトリ構成（§10.2 の具体化）

```
catalog/                          … データ（§10.2 のまま）
  _schema/*.json                  … Zod から生成（手で編集しない。CI で差分なしを確認）
  groups.json  vocab.json
  categories/<分類ID>/category.json
  categories/<分類ID>/items/<要素ID>/item.json, style.css?
  sheets/
src/
  content.config.ts               … コレクション定義
  content/loaders/catalog.ts      … 自作ローダー
  schema/                         … Zod（group, vocab, category, item, params/<描画方式>.ts）
  lib/                            … 純粋関数（color/ units/ sanitize/ attrs/ url/）。DOM に依存しない
  render/                         … 描画方式（registry.ts、swatch/ token-sample/ type-specimen/ snippet/ motion/ sheet/）
  components/                     … ItemFrame.astro、Tree、Breadcrumb、TopBar など
  layouts/BaseLayout.astro
  pages/                          … index、[group]/[category]/index、[group]/[category]/[no]、404
  scripts/                        … クライアント JS（playback, filter, copy, favorites）。各ファイルに予算
  styles/                         … tokens.css、site.css、item-base.css（全 DSD が読む共通 CSS）
  i18n/ja.ts                      … UI 文言を1か所に
test/
  unit/  e2e/  fixtures/malicious/
scripts/                          … check-js-budget.ts、gen-json-schema.ts
```

**content collections の読み方**
- `glob()` ローダーでも読めるが、item.json と style.css を1件にまとめたいので**自作ローダー**にする（50行程度）。`catalog/categories/*/items/*/item.json` を走査し、同じフォルダの `style.css` を文字列で添え、`store.set({ id, data, filePath })` する。`watcher` に `catalog/` を登録して dev で再読込
- コレクション：`groups`・`vocab`（`file()` ローダー）、`categories`、`items`、`sheets`
- コレクションのスキーマは**全分類共通の形**だけを検査する（コレクションごとにスキーマは1つしか持てないため）

**category.json から Zod スキーマを作る方法**
- 描画方式ごとの `params` は TS で手書き（`src/schema/params/*.ts`）。item は `renderMode` を判別子にした `z.discriminatedUnion` ではなく、**分類の `renderMode` を引いて params スキーマを選ぶ**（item に描画方式を重複して持たせない）
- category.json の「客観属性の定義」（例：`{ key: "durationMs", type: "number", unit: "ms", source: "auto" }`、`{ key: "trigger", type: "enum", vocab: "trigger", source: "manual" }`）から `attrsSchemaFor(category)` で Zod オブジェクトを**ビルド時に組み立てる**（number→`z.number()`、enum→`z.enum(vocab[…])`）
- 適用場所は `validateCatalog()`（M1-02）。ビルド（ページ生成前）と Vitest の両方から呼ぶので、データの誤りは必ずどちらかで止まる

---

## 4. 描画方式・DSD・一括停止

### 4.1 M1 で作る範囲
| 描画方式 | M1 | 理由 |
|---|---|---|
| swatch | 動く（マスを塗る・白黒の自動切替・HEX/OKLCH 表示） | 色計算のテスト対象と直結 |
| token-sample | 動く（同じ箱に値だけ変えて並べる） | 最も単純で、DSD の雛形になる |
| motion | 動く（DSD＋再生制御＋`posterAt` の静止表示） | 一括停止の本番検証 |
| snippet | 状態の横並びの枠だけ（状態名と空の箱） | 状態の再現の約束事（下記）を先に決める |
| type-specimen | 枠だけ（params の表を出す） | フォントの自前配信とライセンス項目は M2 |
| sheet | 枠だけ | M2.5 |

- snippet の状態再現の約束事（M1-06 で決める案）：要素の CSS は `:is(:hover, :host([data-state="hover"]) *)` の形で書く。枠側が状態ごとに `data-state` を付けた複製を並べる。許可リスト検査器もこの形だけを許す

### 4.2 Declarative Shadow DOM の出し方（Astro）
```astro
<dc-item data-id={id} data-trigger={trigger}>
  <template shadowrootmode="open">
    <link rel="stylesheet" href={url("styles/item-base.css")} />
    <style set:html={safeCss} />
    <Fragment set:html={safeHtml} />
  </template>
</dc-item>
```
- `set:html` に渡すのは**許可リスト検査を通した文字列だけ**（ビルドで検査、不合格ならビルド失敗）
- Astro の `<style>`（スコープ付き）は影の中に届かないので使わない。共通 CSS は `<link>` で読み、全要素でキャッシュを共有
- DSD は HTML の解析時にしか作られない。`innerHTML` で差し替える方式（Astro の `<ClientRouter />`）とは相性が悪いので**使わない**（§6 の CSS だけの View Transitions にする）
- CSP：`style-src 'self' 'unsafe-inline'`（要素の `<style>` のため）、`script-src 'self'`（インライン script はハッシュで許可）、`connect-src 'none'`

### 4.3 一括停止の仕組み
- ページ CSS は影の中に届かないが、**CSS 変数は継承で届く**。これを使う
  - ページ：`html[data-paused] { --dc-play: paused }`
  - `item-base.css`：`:host(:not([data-playing])) *, :host(:not([data-playing])) { animation-play-state: paused !important }` と `* { animation-play-state: var(--dc-play, running) !important }` 相当（順序と詳細は M0-07 で3ブラウザ確認）
- `playback.ts`（目安 2KB 以下）
  - IntersectionObserver で画面内の `dc-item` に `data-playing` を付け外し（ループ系）。出現系は初回1回だけ付ける
  - すべて停止：`html[data-paused]` を切り替え、`localStorage` に保存。**ちらつき防止に `<head>` のインライン script（数行）で描画前に復元**
  - 速度：各 `shadowRoot.getAnimations()` の `playbackRate` を 1／0.5／0.25 に
  - reduced-motion：`matchMedia` が真なら自動再生しない（`data-playing` を付けない）。再生ボタンでだけ付ける
- JS なしのとき：全件が `posterAt` の静止表示（`animation-delay: calc(-1 * posterAt)` ＋ paused）。閲覧はできる
- 同時再生の上限12件：e2e で `document.querySelectorAll("[data-playing]").length` を測る

---

## 5. 公開方法

- **制約**：private リポジトリで GitHub Pages を使えるのは **GitHub Pro／Team／Enterprise（有料）のみ**。Free プランでは public リポジトリに限られる。また private リポジトリから公開しても、**サイト自体は誰でも見られる**（閲覧制限は Enterprise Cloud のみ）。依頼者のプランの確認が必要
- 有料プランの場合（推奨案どおり）：Actions で `actions/upload-pages-artifact` → `actions/deploy-pages`。Settings → Pages の Source を「GitHub Actions」に
  - `astro.config.ts`：`site: "https://<ユーザー名>.github.io"`、`base: "/dev-base"`
  - リンク・アセットは `BASE_URL` 経由（M0-02 のヘルパー）。e2e も `baseURL` を `/dev-base/` で回し、base 抜けのリンクを検出
- 代替案
  1. **Cloudflare Pages**（無料、private リポジトリ可）：`base: "/"` で動く。Git 連携または Actions から `wrangler pages deploy dist`。Cloudflare Access で閲覧者を絞ることも可能（ヒアリング用 URL を限定公開にしたい場合に有利）。PR ごとのプレビュー URL も出る
  2. リポジトリを public にして GitHub Pages（無料）。カタログの中身はコード集なので公開しても困らない前提なら最も単純
  3. Netlify（無料枠、private 可）
- `base` は環境変数（`PUBLIC_BASE`）で切り替えられるようにし、公開先を後から変えても本体を直さずに済むようにする

---

## 6. サイト自体の演出（§9.1）を軽く作る

- **予算**：カタログ画面の JS は gzip 15KB。配分の目安：playback 2KB、filter 4KB、copy 1KB、favorites 2KB、演出 1KB、余裕 5KB。`scripts/check-js-budget.ts` で `dist/` の各 HTML が読む JS の gzip 合計をページ単位で測り、超えたら CI 失敗
- **画面切替**：CSS だけのページ間 View Transitions（`@view-transition { navigation: auto; }`）。JS 0KB。分類タイル → 分類ページの見出しに `view-transition-name` を付けて共有要素の移動に。未対応ブラウザは普通の遷移になるだけ
- **CSS だけで作る演出**
  - トップの「動く見本帳」：実際の見本（motion 要素）を DSD のまま並べ、`animation-delay` をずらして順番に動かす。画像は使わない
  - 出現：`animation-timeline: view()` を `@supports` で囲んで使う（未対応は静止のまま表示）
  - お気に入り・コピーの反応：ボタンに `data-state` を付け、CSS の `@keyframes` で弾む・チェックの描画（JS は属性を付けるだけ）
  - 分類見出しの絵：その分類の代表見本を拡大して背景に（CSS・SVG のみ）
- **止める仕組みはカタログ見本と共通**：サイトの演出も `html[data-paused]` と `prefers-reduced-motion` で止める。View Transitions も `@media (prefers-reduced-motion: reduce)` と停止時は `::view-transition-group(*) { animation: none }`
- **性能**：演出は `transform`／`opacity` のみ、`will-change` は常用しない。画面外は `content-visibility: auto`。LCP 要素（トップの見出し）に演出をかけない。フォントは文字範囲で分割し、見出し用は `font-display: swap`
- 測定：M0-05 の CI に Lighthouse（`@lhci/cli`）を入れるかは QA 担当と調整。最低限、JS 予算と同時再生数は CI で測る

---

## 未決・確認事項
1. GitHub のプラン（有料なら GitHub Pages、無料なら Cloudflare Pages か public 化）→ 依頼者
2. pnpm を 10 系／12 系のどちらで固定するか → M0-01
3. snippet の状態再現の書き方（§4.1）→ M1-06 で ADR
4. TypeScript 7 への移行時期（`@astrojs/check` の対応待ち）
