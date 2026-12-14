import { expect, test } from "@playwright/test";

test("色を選ぶと 7 色の案が並び、#c= に残る", async ({ page }) => {
  await page.goto("palette/#c=1f6feb");
  const plans = page.locator("[data-palette-list] > li");
  await expect(plans).toHaveCount(6);
  await expect(plans.first().locator(".sw > li")).toHaveCount(7);
  await expect(plans.first().locator('[data-role="main"] .hx')).toHaveText("#1f6feb");
  await page.locator("#hex").fill("#e4002b");
  await expect(plans.first().locator('[data-role="main"] .hx')).toHaveText("#e4002b");
  expect(page.url()).toContain("#c=e4002b");
  await page.locator("#hex").fill("zz");
  await expect(page.locator("#hex")).toHaveAttribute("aria-invalid", "true");
});

test("案を見本に着せると、ほかのページの見本もその色になる", async ({ page }) => {
  await page.goto("palette/#c=1f6feb");
  const btn = page.locator("[data-wear]").nth(1);
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await page.goto("parts/button/");
  const main = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--dc-main"),
  );
  expect(main).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
  await expect(page.locator("[data-dress-box]")).toHaveAttribute("data-on", "");
});

test("カラーの詳細から、その色で配色案を開ける", async ({ page }) => {
  await page.goto("color/color/c01/");
  await page.getByRole("link", { name: /配色案をつくる/ }).click();
  await expect(page.locator('[data-palette-list] [data-role="main"] .hx').first()).toHaveText(
    "#8c6f5a",
  );
});
