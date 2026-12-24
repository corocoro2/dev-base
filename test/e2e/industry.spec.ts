import { expect, test } from "@playwright/test";
import { INDUSTRIES } from "../../src/lib/industries";

// 並べ方の変更で見本の枠が縮むと、中身が読めなくなる。
// ページの見本はカードの幅いっぱい、紙などほかの見本もカードの3割より広いことを見る
for (const x of INDUSTRIES) {
  test(`/industry/${x.id}/ › 見本の枠が縮んでいない`, async ({ page }) => {
    await page.goto(`industry/${x.id}/`);
    const cards = page.locator(".card:has(.stage)");
    expect(await cards.count()).toBeGreaterThan(0);
    const small = await cards.evaluateAll((all) =>
      all
        .filter((c) => {
          const s = c.querySelector(".stage");
          const least = s?.classList.contains("web") ? 0.8 : 0.3;
          return !s || s.clientWidth < c.clientWidth * least;
        })
        .map((c) => c.id),
    );
    expect(small).toEqual([]);
  });
}
