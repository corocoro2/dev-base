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

  test("スマホでは分類を開閉式の一覧から選べ、今いる場所が見出しに出る @mobile", async ({
    page,
  }) => {
    await page.goto("motion/loading/");
    const menu = page.locator(".mnav");
    await expect(menu.locator("summary")).toContainText("07 動き › ローディング");
    await expect(menu.getByRole("link", { name: "角丸" })).toBeHidden();
    await menu.locator("summary").click();
    await menu.getByRole("link", { name: "角丸" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "角丸" })).toBeVisible();
    await expect(page.locator(".mnav summary")).toContainText("03 形 › 角丸");
  });

  test("すべて停止は名前を変えずに押下状態だけ切り替わる", async ({ page }) => {
    await page.goto("motion/loading/");
    const stop = page.getByRole("button", { name: "すべて停止" });
    await stop.click();
    await expect(stop).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "すべて停止" })).toBeVisible();
  });
});
