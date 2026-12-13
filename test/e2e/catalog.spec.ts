import { expect, test } from "@playwright/test";

test.describe("分類ページ", () => {
  test("トップ → 大分類 → 分類 とたどれる", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("link", { name: /動き/ }).last().click();
    await expect(page.getByRole("heading", { level: 1, name: "動き" })).toBeVisible();
    await page
      .getByRole("link", { name: /ローディング/ })
      .last()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "ローディング" })).toBeVisible();
  });

  test("左の木が今の分類を示す @desktop", async ({ page }) => {
    await page.goto("shape/radius/");
    await expect(page.locator('.tree [aria-current="page"]')).toHaveText("角丸");
  });

  test("見本の数と値が出る", async ({ page }) => {
    await page.goto("color/color/");
    await expect(page.locator(".card")).toHaveCount(12);
    await expect(page.locator("#c01")).toContainText("#8c6f5a");
    await expect(page.locator("#c01")).toContainText("01-01-01");
  });

  test("媒体を「紙」にすると Web だけの見本が隠れ、次に開いても続く", async ({ page }) => {
    await page.goto("motion/loading/");
    await expect(page.locator(".card").first()).toBeVisible();
    await page.getByRole("button", { name: "紙" }).click();
    await expect(page.locator(".card").first()).toBeHidden();
    await expect(page.locator('.media-note[data-when="print"]')).toBeVisible();
    await page.goto("shape/radius/");
    // 角丸は Web と紙の両方なので見える
    await expect(page.locator(".card").first()).toBeVisible();
    await page.goto("motion/loading/");
    await expect(page.locator(".card").first()).toBeHidden();
  });
});
