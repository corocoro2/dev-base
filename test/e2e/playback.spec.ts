import { expect, type Page, test } from "@playwright/test";

const state = (page: Page, id: string) =>
  page.evaluate((id) => {
    const host = document.querySelector(`dc-item[data-id="${id}"]`);
    const el = host?.shadowRoot?.querySelector("*:not(link):not(style)");
    return el ? getComputedStyle(el).animationPlayState : "none";
  }, id);

test.describe("見本の隔離と再生制御 @xbrowser", () => {
  test("Declarative Shadow DOM で隔離される", async ({ page }) => {
    await page.goto("lab/isolation/");
    const hasRoot = await page.evaluate(
      () => !!document.querySelector('dc-item[data-id="leak"]')?.shadowRoot,
    );
    expect(hasRoot).toBe(true);
    // 中の CSS が外に漏れない
    await expect(page.locator("#outside")).not.toHaveCSS("color", "rgb(180, 0, 0)");
    // 中の CSS は中では効く
    const inner = await page.evaluate(() => {
      const p = document.querySelector('dc-item[data-id="leak"]')?.shadowRoot?.querySelector("p");
      return p ? getComputedStyle(p).color : "";
    });
    expect(inner).toBe("rgb(180, 0, 0)");
  });

  test("画面内の見本だけ再生し、画面外は止まっている", async ({ page }) => {
    await page.goto("lab/isolation/");
    await expect(page.locator('dc-item[data-id="spin"]')).toHaveAttribute("data-playing", "");
    expect(await state(page, "spin")).toBe("running");
    await expect(page.locator('dc-item[data-id="far"]')).not.toHaveAttribute("data-playing", "");
    expect(await state(page, "far")).toBe("paused");
  });

  test("すべて停止で影の中の動きも止まり、再読み込み後も保たれる", async ({ page }) => {
    await page.goto("lab/isolation/");
    await expect(page.locator('dc-item[data-id="spin"]')).toHaveAttribute("data-playing", "");
    await page.locator("#stop-all").click();
    await expect(page.locator("#stop-all")).toHaveAttribute("aria-pressed", "true");
    expect(await state(page, "spin")).toBe("paused");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-paused", "");
    expect(await state(page, "spin")).toBe("paused");
  });

  test("視差効果を減らす設定では自動再生しない", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("lab/isolation/");
    await page.waitForTimeout(300);
    expect(await page.locator("dc-item[data-playing]").count()).toBe(0);
    expect(await state(page, "spin")).toBe("paused");
  });
});
