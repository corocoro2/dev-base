import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("見せるモード", () => {
  test("1件ずつ大きく出し、← → で送り、Esc で一覧に戻る", async ({ page }) => {
    await page.goto("parts/card/");
    // 件数は見本の追加で増えるので、一覧から数える
    const total = await page.locator(".grid > .card").count();
    const ids = await page.locator(".grid > .card").evaluateAll((l) => l.map((x) => x.id));
    const last = await page.locator(".grid > .card").last().getAttribute("id");
    const start = page.getByRole("button", { name: "見せる", exact: true });
    await start.click();
    const bar = page.getByRole("group", { name: "見せるモード" });
    await expect(bar).toBeVisible();
    await expect(bar).toContainText(`1 / ${total}`);
    await expect(page.locator(".grid > .card:visible")).toHaveCount(1);
    await expect(page.locator(".card[data-on]")).toHaveAttribute("id", ids[0] ?? "");

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".card[data-on]")).toHaveAttribute("id", ids[1] ?? "");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator(".card[data-on]")).toHaveAttribute("id", last ?? "");
    await expect(bar).toContainText(`${total} / ${total}`);

    await page.keyboard.press("Escape");
    await expect(bar).toBeHidden();
    await expect(page.locator(".grid > .card:visible")).toHaveCount(total);
    await expect(start).toBeFocused();
  });

  test("絞り込んだものだけを送る", async ({ page }) => {
    await page.goto("motion/hover/");
    const first = page.locator("[data-filter]").first();
    const opt = await first.locator("option").nth(1).getAttribute("value");
    await first.selectOption(opt ?? "");
    const shown = await page.locator(".grid > .card:visible").count();
    await page.getByRole("button", { name: "見せる", exact: true }).click();
    await expect(page.getByRole("group", { name: "見せるモード" })).toContainText(`1 / ${shown}`);
  });

  test("見せている間もアクセシビリティ違反がない", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("page/page-top/");
    await page.getByRole("button", { name: "見せる", exact: true }).click();
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  test("ボタンで送れる（スマホ）", async ({ page }) => {
    await page.goto("parts/button/");
    const second = await page.locator(".grid > .card").nth(1).getAttribute("id");
    await page.getByRole("button", { name: "見せる", exact: true }).click();
    await page.getByRole("button", { name: "次の見本" }).click();
    await expect(page.locator(".card[data-on]")).toHaveAttribute("id", second ?? "");
    await page.getByRole("button", { name: "戻る" }).click();
    await expect(page.getByRole("group", { name: "見せるモード" })).toBeHidden();
  });
});

test("表紙の「色を着せてみる」で、表紙の見本の色が変わる", async ({ page }) => {
  await page.goto("./");
  const main = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue("--dc-main"));
  await page.getByRole("group", { name: "色を着せてみる" }).getByRole("button").first().click();
  await expect.poll(main).not.toBe("");
  await page.getByRole("button", { name: "既定の色" }).click();
  await expect.poll(main).toBe("");
});
