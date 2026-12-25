import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// 見本の中身が、見本の枠から横にはみ出していないこと。スマホの狭い幅（360px）に加え、
// PC の 1500px でも見る。列が増えて、1つの札がスマホより細くなる幅だから
// 中で横に送る作りのもの（スクロール連動・画面切替・流れる文字）は、はみ出しが見せ方なので除く
const ROOT = "catalog/categories";
const SKIP = new Set(["scroll", "transition", "text-motion"]);
const cats = readdirSync(ROOT)
  .filter((c) => !SKIP.has(c))
  .map((c) => {
    const j = JSON.parse(readFileSync(`${ROOT}/${c}/category.json`, "utf8"));
    return `${j.group}/${c}/`;
  });

for (const [name, width] of [
  ["スマホの幅で見本が収まる @mobile", 360],
  ["PC の細い札で見本が収まる @desktop", 1500],
] as const)
  test.describe(name, () => {
    for (const path of cats)
      test(`/${path}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(path);
        const over = await page.evaluate(() => {
          const res: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth + 1)
            res.push("ページが横にはみ出す");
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

// ページ全体・紙面の見本は高さが決まっているので、下に入りきらない文字は黙って切れる。1件ずつ測って見つける
const sheets = readdirSync(ROOT)
  .map((c) => JSON.parse(readFileSync(`${ROOT}/${c}/category.json`, "utf8")))
  .filter((c) => c.renderMode === "sheet")
  .map((c) => `${c.group}/${c.id}/`);
test.describe("高さの決まった見本で文字が切れない", () => {
  for (const path of sheets)
    test(`/${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("main dc-item")].flatMap((host) => {
          if (!host.shadowRoot) return [];
          const box = host.getBoundingClientRect();
          const walk = document.createTreeWalker(host.shadowRoot, NodeFilter.SHOW_TEXT);
          const res: string[] = [];
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const text = n.textContent?.trim();
            if (!text || n.parentElement?.closest("style")) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            const r = range.getBoundingClientRect();
            if (r.width === 0) continue;
            const over = Math.max(r.bottom - box.bottom, r.right - box.right, box.left - r.left);
            if (over > 1)
              res.push(`${host.dataset.id}「${text.slice(0, 16)}」${Math.round(over)}px`);
          }
          return res;
        }),
      );
      expect(cut).toEqual([]);
    });
});
