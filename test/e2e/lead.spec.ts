import { expect, test } from "@playwright/test";

test("一覧の先頭の1件は大きく、用途の一言が付く", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("parts/button/");
  const cards = page.locator(".grid > .card");
  const a = await cards.nth(0).boundingBox();
  const b = await cards.nth(3).boundingBox();
  expect(a?.width ?? 0).toBeGreaterThan((b?.width ?? 0) * 1.8);
  await expect(page.locator("#bt01 .use")).not.toBeEmpty();
});

test("小さい部品は、スマホでも2列に並ぶ", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("parts/button/");
  const cards = page.locator(".grid > .card");
  const a = await cards.nth(1).boundingBox();
  const b = await cards.nth(2).boundingBox();
  expect(a?.y).toBe(b?.y);
  expect(b?.x ?? 0).toBeGreaterThan(a?.x ?? 0);
});

test("用途の言葉でも探せる", async ({ page }) => {
  await page.goto(`search/?q=${encodeURIComponent("星取表")}`);
  await expect(page.locator("#tb16")).toBeVisible();
});
