import { expect, test } from "@playwright/test";

test.describe("見本の幅を変えて見る", () => {
  test("幅を選ぶと見本が置かれた幅に合わせて組み替わる @desktop", async ({ page }) => {
    await page.goto("nav/header/hd07/");
    const widths = page.getByRole("group", { name: "見本の幅" });
    const menu = page.locator(".show").getByRole("button", { name: "メニュー" });
    const nav = page.locator(".show").getByRole("navigation", { name: "サイト" });

    await widths.getByRole("button", { name: "スマホ 360" }).click();
    await expect(widths.getByRole("button", { name: "スマホ 360" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("[data-width-now]")).toHaveText("360px");
    await expect(menu).toBeVisible();
    await expect(nav).toBeHidden();

    await widths.getByRole("button", { name: "タブレット 768" }).click();
    await expect(page.locator("[data-width-now]")).toHaveText("768px");
    await expect(menu).toBeHidden();
    await expect(nav).toBeVisible();

    await widths.getByRole("button", { name: "いっぱい" }).click();
    await expect(page.locator("[data-detail]")).not.toHaveAttribute("data-wide", "");
  });

  test("区画の見本は広い幅で見せ、HTML は字下げして出す @desktop", async ({ page }) => {
    await page.goto("section/news/nw01/");
    const show = await page.locator(".show").boundingBox();
    expect(show?.width).toBeGreaterThan(900);
    await expect(page.locator("#html-nw01")).toContainText(
      /\n( +)<li class="k1">\n\1 {2}<a href="#sample">/,
    );
  });

  test("色や動きの見本には出さない", async ({ page }) => {
    await page.goto("motion/loading/ld01/");
    await expect(page.getByRole("group", { name: "見本の幅" })).toHaveCount(0);
  });
});

test("詳細ページ：色分けしたコードは見たままの文字でコピーでき、下に同じ分類の次の見本が並ぶ", async ({
  page,
}) => {
  await page.goto("page/page-list/ls14/");
  const html = page.locator("#html-ls14");
  await expect(html.locator("i.t").first()).toHaveText("<div");
  expect(
    (await html.textContent())?.startsWith(
      '<div class="dc-ls14">\n  <div class="dc-in">\n    <div class="pg">\n      <div class="hd">',
    ),
  ).toBe(true);
  const more = page.locator(".more .card");
  await expect(more).toHaveCount(4);
  await more.first().locator(".no a").click();
  await expect(page).toHaveURL(/page-list\/ls15\/$/);
});
