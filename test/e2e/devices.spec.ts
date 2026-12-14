import { expect, test } from "@playwright/test";

test.describe("PC とスマホの形を並べる", () => {
  test("ヘッダーは PC ではナビを並べ、スマホではメニューのボタンに畳む", async ({ page }) => {
    await page.goto("nav/header/");
    const card = page.locator("#hd01");
    const pc = card.locator(".dev.pc");
    const sp = card.locator(".dev.sp");
    await expect(pc.getByRole("navigation", { name: "サイト" })).toBeVisible();
    await expect(pc.getByRole("button", { name: "メニュー" })).toBeHidden();
    await expect(sp.getByRole("navigation", { name: "サイト" })).toBeHidden();
    await expect(sp.getByRole("button", { name: "メニュー" })).toBeVisible();
    // 2つは本来の幅で組まれ、カードの幅に合わせて縮められている
    const w = await pc.locator(".vp").evaluate((e) => getComputedStyle(e).width);
    expect(w).toBe("1024px");
    const zoom = await pc.locator(".vp").evaluate((e) => Number((e as HTMLElement).style.zoom));
    expect(zoom).toBeGreaterThan(0);
    expect(zoom).toBeLessThanOrEqual(1);
  });

  test("幅で形が変わらない分類は、これまでどおり1つの枠", async ({ page }) => {
    await page.goto("parts/button/");
    await expect(page.locator("[data-devs]")).toHaveCount(0);
  });
});
