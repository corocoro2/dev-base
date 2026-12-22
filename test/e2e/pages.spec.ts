import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// ビルド結果の HTML を列挙して、全ページに同じ検査をかける（ページを足すとテストも増える）
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const pages = walk("dist")
  .filter((f) => f.endsWith(".html") && !f.endsWith("404.html"))
  // 転送だけのページ（番号の固定リンク、移った分類の古い URL）は、catalog.spec で別に確かめる
  .filter((f) => !readFileSync(f, "utf8").includes("/moved.js"))
  .map((f) => relative("dist", f).replace(/index\.html$/, ""));

// 見本の詳細ページは作りが同じなので、axe は分類ごとに最初の1件だけにかける（時間の節約）
const depth = (p: string) => p.split("/").filter(Boolean).length;
const axeTargets = new Set(
  pages.filter((p, i) => {
    if (depth(p) < 3) return true;
    const parent = p.split("/").slice(0, 2).join("/");
    return pages.findIndex((q) => depth(q) === 3 && q.startsWith(`${parent}/`)) === i;
  }),
);

for (const path of pages) {
  test.describe(`/${path}`, () => {
    test("エラーなく表示され、外部へ通信しない", async ({ page, baseURL }) => {
      const errors: string[] = [];
      const external: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (!r.url().startsWith(new URL(baseURL ?? "").origin)) external.push(r.url());
      });
      await page.goto(path);
      // 見本の中（影の中）にも h1 があるので、ページの見出し（文書の先頭側）を見る
      await expect(page.locator("h1").first()).toBeVisible();
      expect(errors).toEqual([]);
      expect(external).toEqual([]);
      // 横にはみ出さない（スマホで横に揺れる・切れるのを防ぐ）
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      // 上のバーは1行（高さが変わらない）
      await expect(page.locator("header.bar")).toHaveCSS("height", "60px");
    });

    test("いちばん狭い画面（幅320）でも横にはみ出さず、上のバーが1行 @mobile", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await expect(page.locator("header.bar")).toHaveCSS("height", "60px");
    });

    for (const scheme of axeTargets.has(path) ? (["light", "dark"] as const) : []) {
      test(`アクセシビリティ違反がない（${scheme}）`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.goto(path);
        const r = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }
  });
}

test("キーボードで本文へ移動できる", async ({ page }) => {
  await page.goto("");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
});
