import { expect, test } from "@playwright/test";

test.describe("分類の解説と逆引き", () => {
  test("使わない時から、代わりの分類へ移れる", async ({ page }) => {
    await page.goto("status/modal/");
    await page.getByRole("link", { name: "使い分けと目安" }).click();
    const guide = page.locator("#guide");
    await expect(guide).toBeInViewport();
    await guide.getByRole("link", { name: "トースト" }).click();
    await expect(page).toHaveURL(/\/status\/toast\/$/);
  });

  test("逆引きから、分類の解説へ着く", async ({ page }) => {
    await page.goto("guide/");
    const row = page.getByRole("listitem").filter({ hasText: "作業を止めずに知らせる" });
    await row.getByRole("link", { name: "トースト" }).click();
    await expect(page.locator("#guide")).toBeInViewport();
  });
});

test("配布書体を使う見本は、書体の入手先へつなぐ", async ({ page }) => {
  await page.goto("type/lettering/lt04/");
  await page.getByRole("link", { name: "Dela Gothic One" }).click();
  await expect(page).toHaveURL(/\/type\/font\/fn\d+\/$/);
});
