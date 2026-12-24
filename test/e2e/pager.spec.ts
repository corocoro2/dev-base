import { expect, test } from "@playwright/test";

test("見本の詳細：← → キーで前後の見本へ移る @desktop", async ({ page, isMobile }) => {
  test.skip(isMobile, "キーボードの操作だけを見る");
  await page.goto("nav/sidebar/sb02/");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/sb03\/$/);
  await page.waitForLoadState("load");
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/sb02\/$/);
  // 修飾キー付きでは動かない
  await page.keyboard.press("Alt+ArrowRight");
  await expect(page).toHaveURL(/sb02\/$/);
});

test("トップ：ひな形の帯が並び、「おまかせで1件」で見本が開く @desktop", async ({ page }) => {
  await page.goto("./");
  const cards = page.locator(".gal .gcard");
  expect(await cards.count()).toBeGreaterThanOrEqual(8);
  await page.locator("[data-random]").click();
  await page.waitForURL((u) => !u.pathname.endsWith("/dev-base/"));
  await expect(page).toHaveURL(/\/[a-z-]+\/[a-z-]+\/[a-z0-9]+\/$/);
});

// 番号の一覧には大分類・分類も入っている。乱数の両端と間を固定し、どれでも見本が開くことを見る
for (const r of [0, 0.03, 0.5, 0.999]) {
  test(`トップ：「おまかせで1件」は分類ではなく見本を開く（乱数 ${r}） @desktop`, async ({
    page,
  }) => {
    await page.addInitScript((v) => {
      Math.random = () => v;
    }, r);
    await page.goto("./");
    await page.locator("[data-random]").click();
    await page.waitForURL((u) => !u.pathname.endsWith("/dev-base/") && !u.pathname.includes("/n/"));
    await expect(page.locator(".show").first()).toBeVisible();
  });
}

test("トップ：ひな形の帯を → ← ボタンで送れる @desktop", async ({ page, isMobile }) => {
  test.skip(isMobile, "指で送れる端末ではボタンを出さない");
  await page.goto("./");
  const strip = page.locator("#gal-strip");
  const prev = page.locator('[data-strip="-1"]');
  const next = page.locator('[data-strip="1"]');
  await expect(prev).toBeDisabled();
  await next.click();
  await expect.poll(() => strip.evaluate((s) => s.scrollLeft)).toBeGreaterThan(100);
  await expect(prev).toBeEnabled();
});
