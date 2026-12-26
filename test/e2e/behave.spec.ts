import { expect, test } from "@playwright/test";

test("タブは、押しても矢印キーでも選べる。選んでもページは移動しない", async ({ page }) => {
  await page.goto("n/05-05-01/");
  await expect(page).toHaveURL(/tab01\/$/);
  const tabs = page.locator(".show").getByRole("tab");
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(2)).toBeFocused();
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/tab01\/$/);
});

test("画面切替は、動きを減らす設定でも、押せば進んで戻せる", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("motion/transition/tr02/");
  const it = page.locator(".show dc-item");
  await expect(it).not.toHaveAttribute("data-demo");
  await page
    .locator(".show")
    .getByRole("button", { name: /進める・戻す$/ })
    .click();
  await expect(it).toHaveAttribute("data-demo", "");
  await it.click();
  await expect(it).not.toHaveAttribute("data-demo");
});

test("見せるモードで、紙面の見本と用途の文字が重ならない", async ({ page }) => {
  await page.goto("print/flyer/");
  await page.getByRole("button", { name: "見せる", exact: true }).first().click();
  const on = page.locator(".card[data-on]");
  for (let i = 0; i < 4; i++) {
    const a = await on.locator(".stage").boundingBox();
    const b = await on.locator(".use").boundingBox();
    expect((a?.y ?? 0) + (a?.height ?? 0)).toBeLessThanOrEqual(b?.y ?? 0);
    await page.keyboard.press("ArrowRight");
  }
});

test("まとめてコピーは、HTML と CSS を1つにして渡す @desktop", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("n/04-01-01/");
  await page.getByRole("button", { name: /まとめてコピー/ }).click();
  const all = await page.evaluate(() => navigator.clipboard.readText());
  expect(all).toMatch(/^<style>\n\.dc-bt01 \{[\s\S]+<\/style>\n<div class="dc-bt01">/);
  await page.getByRole("button", { name: /AI への指示文/ }).click();
  const ai = await page.evaluate(() => navigator.clipboard.readText());
  expect(ai).toContain("04-01-01");
  expect(ai).toContain('<div class="dc-bt01">');
  expect(ai).not.toMatch(/\{\d\}/);
});
