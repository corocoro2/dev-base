import { expect, test } from "@playwright/test";

test("一覧から1件を開き、プレビューで同じ組み合わせが開く", async ({ page }) => {
  await page.goto("examples/");
  await expect(page.locator(".exc")).toHaveCount(8);
  await page.getByRole("link", { name: "山の宿" }).click();
  await expect(page.locator("h1").first()).toHaveText("山の宿");
  // 書体は、枠が見えたページの分だけ読み込む
  await expect(page.locator('head link[href$="fonts/shippori-mincho.css"]')).toHaveCount(1);
  await expect(page.locator('head link[href*="fonts/klee-one"]')).toHaveCount(0);
  const ids = await page
    .locator(".pc dc-item")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
  await page.getByRole("link", { name: "プレビューで開く" }).click();
  await expect(page.locator("[data-pv-stage] dc-item").first()).toBeVisible();
  const opened = await page
    .locator("[data-pv-stage] dc-item")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
  expect(opened).toEqual(ids);
});

test("どちらの幅も、組んだページが枠の幅ちょうどに収まる @mobile", async ({ page }) => {
  await page.goto("examples/salon/");
  for (const fig of await page.locator("figure").all()) {
    const [frame, inner] = await fig.evaluate((f) => {
      const w = (s: string) => f.querySelector(s)?.getBoundingClientRect().width ?? 0;
      return [w(".scr"), w(".page")] as const;
    });
    expect(Math.abs(frame - inner)).toBeLessThan(3);
  }
});

test("一覧の窓の中は、読み上げにもタブ移動にも出ない", async ({ page }) => {
  await page.goto("examples/");
  await expect(page.locator(".win .comp").first()).toHaveAttribute("inert", "");
  await expect(page.locator(".win .comp").first()).toHaveAttribute("aria-hidden", "true");
});
