import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const main = (page: Page) =>
  page.evaluate(() => document.documentElement.style.getPropertyValue("--dc-main"));

test.describe("見本の着せ替え", () => {
  test("選ぶと全部の見本の色が変わり、次のページでも残る。既定に戻せる", async ({ page }) => {
    await page.goto("parts/card/");
    await page.locator(".dress summary").click();
    await page.locator('[data-dress="dm03"]').click();
    await expect(page.locator('[data-dress="dm03"]')).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => main(page)).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
    // 影の中の見本が実際にその色で描かれる
    const inner = await page
      .locator("dc-item")
      .first()
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--dc-main"));
    expect(inner.trim()).not.toBe("");

    await page.keyboard.press("Escape");
    await expect(page.locator(".dress")).not.toHaveAttribute("open");
    await page.goto("nav/header/");
    expect(await main(page)).not.toBe("");

    await page.locator(".dress summary").click();
    await page.getByRole("button", { name: "既定の色に戻す" }).click();
    await expect.poll(() => main(page)).toBe("");
  });

  test("受け渡し URL の d= で開くと、その色で見える（d= は読んだら外す）", async ({ page }) => {
    await page.goto("parts/button/#v=1&d=c12");
    await expect(page.locator('[data-dress="c12"]')).toHaveAttribute("aria-pressed", "true");
    expect(await main(page)).not.toBe("");
    expect(new URL(page.url()).hash).toBe("");
  });

  test("知らない ID は無視して既定のまま", async ({ page }) => {
    await page.goto("parts/button/#v=1&d=zz99");
    expect(await main(page)).toBe("");
  });

  test("お気に入りの受け渡し URL に今の着せ替えが入る", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "クリップボードの許可は chromium で確認");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("parts/button/");
    await page.locator(".dress summary").click();
    await page.locator('[data-dress="dm05"]').click();
    await expect(page.locator('[data-dress="dm05"]')).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await page.locator(".fav").first().click();
    await page.goto("favorites/");
    await page.locator("[data-share-copy]").click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain("d=dm05");
  });

  // 薄い色（そのままでは文字に使えない）を選んでも、見本が読めること
  for (const id of ["c22", "c10"])
    for (const scheme of ["light", "dark"] as const)
      test(`${id} を着せても読める（${scheme}）`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.goto(`parts/card/#v=1&d=${id}`);
        for (const path of [
          "parts/card/",
          "parts/button/",
          "nav/tabs/",
          "status/toast/",
          "nav/menu/",
          "status/modal/",
          "status/empty/",
          "parts/tag/",
        ]) {
          await page.goto(path);
          const r = await new AxeBuilder({ page }).withTags(["wcag2aa"]).analyze();
          expect(r.violations.map((v) => `${path} ${v.id}: ${v.nodes.length}`)).toEqual([]);
        }
      });
});
