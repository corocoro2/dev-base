// @ts-check
import { defineConfig } from "astro/config";

// 公開先が決まるまで base は環境変数で切り替える（GitHub Pages なら "/dev-base"）
const base = process.env.PUBLIC_BASE ?? "/";
const site = process.env.PUBLIC_SITE ?? "http://localhost:4321";

export default defineConfig({
  site,
  base,
  output: "static",
  trailingSlash: "always",
  build: { inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
  // CSP（script-src 'self'）のため、スクリプトや資産をインライン化しない
  vite: { build: { assetsInlineLimit: 0 } },
});
