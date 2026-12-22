import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// 印刷で見切れない：上のバーなど画面に貼り付く部品が紙面に重ならず、紙の幅（A4 から余白を引いた幅）から横にはみ出さない。
// 分類の一覧すべてと、道具のページ（ヒアリングのまとめを含む）で確かめる
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const depth = (p: string) => p.split("/").filter(Boolean).length;
const pages = walk("dist")
  .filter((f) => f.endsWith("index.html") && !readFileSync(f, "utf8").includes("/moved.js"))
  .map((f) => f.slice("dist".length).replace(/index\.html$/, ""))
  .filter((p) => !p.startsWith("/lab/") && !p.startsWith("/preview/") && depth(p) <= 2);

// A4（210mm）から左右 12mm の余白を引いた幅 ≒ 703px
const PAPER = 703;

for (const path of pages) {
  test(`${path} は印刷で見切れない @desktop`, async ({ page }) => {
    await page.setViewportSize({ width: PAPER, height: 1000 });
    await page.goto(path.replace(/^\//, ""));
    // ヒアリングは、いくつか答えてから「まとめ」を印刷する（依頼者に渡す紙）
    if (path.startsWith("/hearing/") && depth(path) === 2) {
      await page.locator("section:not([hidden]) [data-opt]").first().click();
      await page.locator('[data-jump="summary"]').click();
    }
    await page.emulateMedia({ media: "print" });
    const r = await page.evaluate(() => {
      const stuck: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        const cs = getComputedStyle(el);
        if (
          (cs.position === "fixed" || cs.position === "sticky") &&
          cs.display !== "none" &&
          el.getClientRects().length > 0
        )
          stuck.push(`${el.tagName.toLowerCase()}.${el.className}`);
      }
      // 縮めて見せる枠（PC・スマホ）が、枠の中で切れていない
      const clipped = [...document.querySelectorAll<HTMLElement>("[data-devs] .vp")]
        .filter((vp) => vp.getBoundingClientRect().width > (vp.parentElement?.clientWidth ?? 0) + 1)
        .map((vp) => vp.closest(".card")?.id ?? "?");
      return {
        stuck,
        clipped,
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        bar: getComputedStyle(document.querySelector("header.bar") as Element).display,
      };
    });
    expect(r.bar).toBe("none");
    expect(r.stuck).toEqual([]);
    expect(r.clipped).toEqual([]);
    expect(r.over).toBeLessThanOrEqual(0);
  });
}
