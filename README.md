# dev-base

Web と紙もののデザイン要素を実物で並べたカタログ兼、デザイン定義書の作成サイト（静的サイト）。

- 要件定義：[docs/requirements.md](docs/requirements.md)
- 決定記録：[docs/adr/](docs/adr/README.md)
- 会議の議事録：[docs/meetings/](docs/meetings/)
- 試作（イメージ確認用）：[docs/prototype/index.html](docs/prototype/index.html)

## 開発

Node.js 24 と pnpm（`packageManager` で版を固定）を使います。

```bash
pnpm install
```

```bash
pnpm dev
```

```bash
pnpm check
```

```bash
pnpm build && pnpm budget && pnpm e2e
```

- `catalog/`：カタログのデータ（1要素＝1データ）
- `catalog/scenes/`：見本の写真の場所に入れる絵の元。使うときは中身を `<svg class="pic">` として `markup.html` に貼る
- `src/`：サイト本体（Astro）
- `test/unit`：Vitest、`test/e2e`：Playwright（axe-core を含む）
