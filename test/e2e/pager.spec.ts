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
