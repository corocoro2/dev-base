# 議事録：M0 着手時の実装計画会議（2026-12-11）

- 参加：フロントエンド設計（`frontend.md`）、品質・運用（`qa-ops.md`）、ビジュアル・モーション（`visual.md`、新任）／取りまとめ：メインのセッション
- 進め方：各担当が計画を1回出し、取りまとめ役が統合（今回は対立が小さいため1回で終了）

## 決定

| # | 決定 | 出典 |
|---|---|---|
| D1 | M0 は frontend.md §1 の M0-01〜09 の順で進める。PR は「M0 土台」を1本にまとめ、作業ごとにコミットを分ける（依頼者のレビュー回数を減らすため） | frontend, 取りまとめ |
| D2 | 版：Node 24（作業環境にも 24.24.0 を導入済み）、pnpm 12.29.0 を `packageManager` で固定、astro ^7.5、TypeScript ~6.0（@astrojs/check が 7 未対応）、Biome 2.6.10 固定、Playwright 1.66.0 固定、zod は `astro/zod` を使う | frontend |
| D3 | CI：static（biome ci → astro check → vitest）と build を並列 → e2e（Chromium）＋ xbrowser（Firefox・WebKit、`@xbrowser` タグのみ）→ main のみ公開。コミット前フックは入れず CI を唯一の門にする | qa-ops |
| D4 | M0 で入れるテスト：全ページ smoke＋axe（明暗）、外部通信なし、reduced-motion とすべて停止、DSD の隔離、JS 予算 | qa-ops |
| D5 | DSD は `<template shadowrootmode>`＋検査済み文字列。Astro の ClientRouter は使わず、画面切替は CSS だけの View Transitions | frontend |
| D6 | サイトのコンセプトは「番号つき見本帳」。依頼者の初期4色を基調、UI 書体は Zen Kaku Gothic New、番号・コードは IBM Plex Mono（いずれも OFL、自前配信）。色と動きは見本に持たせ、枠は静か | visual |
| D7 | 演出は transform・opacity・clip-path のみ、サイト側の無限ループは最大6件、reduced-motion とすべて停止で View Transitions も含めて止める | visual, qa-ops |
| D8 | 動きは8小分類×15件＝120件を初期案とする（visual.md §2）。M2 で順次データ化 | visual |
| D9 | ADR は「背景・決定・選択肢・結果・検査」の書式。M0 で 0001〜0011 を書く | qa-ops |
| D10 | 試作が読む Google Fonts は本番では使わない（外部通信なしの要件） | frontend |

## 依頼者に確認すること

1. **公開先**：private リポジトリで GitHub Pages を使うには有料プラン（Pro 以上）が必要で、公開したサイトは誰でも見られる。選択肢：(a) GitHub の有料プランで Pages (b) リポジトリを public にして Pages（無料） (c) Cloudflare Pages（無料、private のまま、閲覧者の制限も可能）
2. **トップの動きの量**：推奨＝開いたときに約1秒だけ順に現れて静止／別案＝常にゆっくり入れ替わる
3. **分類見出しの絵**：推奨＝代表見本の縮小を並べてビルド時に自動生成／別案＝描きおろしの線画
