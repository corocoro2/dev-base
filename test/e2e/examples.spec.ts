import { expect, test } from "@playwright/test";

test("一覧から1件を開き、プレビューで同じ組み合わせが開く", async ({ page }) => {
  await page.goto("examples/");
  await expect(page.locator(".exc")).toHaveCount(16);
  await page.getByRole("link", { name: "山の宿" }).click();
  await expect(page.locator("h1").first()).toHaveText("山の宿");
  // 書体は、枠が見えたページの分だけ読み込む
  await expect(page.locator('head link[href$="fonts/shippori-mincho.all.css"]')).toHaveCount(1);
  await expect(page.locator('head link[href*="fonts/klee-one"]')).toHaveCount(0);
  // プレビューの枠は番号を持たないので、見本の中の文字で比べる
  const texts = (sel: string) =>
    page.locator(sel).evaluateAll((els) =>
      els.map((e) =>
        [...(e.shadowRoot?.children ?? [])]
          .filter((x) => x.tagName !== "STYLE")
          .map((x) => x.textContent?.replace(/\s+/g, ""))
          .join(""),
      ),
    );
  const built = await texts(".pc dc-item");
  expect(built).toHaveLength(8);
  await page.getByRole("link", { name: "プレビューで開く" }).click();
  await expect(page.locator("[data-pv-stage] dc-item").first()).toBeVisible();
  expect(await texts("[data-pv-stage] dc-item")).toEqual(built);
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
