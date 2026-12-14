import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// スマホの狭い幅（360px）で、見本の中身が見本の枠から横にはみ出していないこと。
// 中で横に送る作りのもの（スクロール連動・画面切替・流れる文字）は、はみ出しが見せ方なので除く
const ROOT = "catalog/categories";
const SKIP = new Set(["scroll", "transition", "text-motion"]);
const cats = readdirSync(ROOT)
  .filter((c) => !SKIP.has(c))
  .map((c) => {
    const j = JSON.parse(readFileSync(`${ROOT}/${c}/category.json`, "utf8"));
    return `${j.group}/${c}/`;
  });

test.describe("スマホの幅で見本が収まる @mobile", () => {
  for (const path of cats)
    test(`/${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      const over = await page.evaluate(() => {
        const res: string[] = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) res.push("ページが横にはみ出す");
        for (const host of document.querySelectorAll<HTMLElement>("dc-item")) {
          const sr = host.shadowRoot;
          const h = host.getBoundingClientRect();
          if (!sr || h.width === 0) continue;
          for (const el of sr.querySelectorAll("*")) {
            if (el.closest("svg") && el.tagName !== "svg") continue;
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden") continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0) continue;
            // 枠の中で切り取られて見えないものは数えない
            let clipped = false;
            for (let a = el.parentElement; a; a = a.parentElement)
              if (getComputedStyle(a).overflowX !== "visible") {
                clipped = true;
                break;
              }
            if (clipped) continue;
            const o = Math.max(r.right - h.right, h.left - r.left);
            if (o > 2) {
              res.push(`${host.dataset.id}: ${Math.round(o)}px`);
              break;
            }
          }
        }
        return res;
      });
      expect(over).toEqual([]);
    });
});
