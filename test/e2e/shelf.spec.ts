import { expect, test } from "@playwright/test";

test("アイコンを1つ押すと、その SVG だけがコピーされる", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("deco/icon/");
  const shelf = page.getByRole("region", { name: "1つずつ使う" });
  await shelf.getByRole("button", { name: "自転車" }).click();
  await expect(shelf.getByRole("button", { name: "自転車" })).toHaveAttribute("data-done", "");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^<svg xmlns="[^"]+" width="24".*<\/svg>$/);
  expect(text.match(/<svg/g)).toHaveLength(1);
});

test("お気に入りが空のあいだは、使えない操作の代わりに付けはじめの見本を出す", async ({ page }) => {
  await page.goto("favorites/");
  const start = page.getByRole("region", { name: "ここから付けはじめる" });
  const copy = page.getByRole("button", { name: "共有用のURLをコピー" });
  await expect(start).toBeVisible();
  await expect(copy).toBeHidden();
  await start.locator("[data-fav]").first().click();
  await expect(page.locator('[data-list="fav"] li')).toHaveCount(1);
  await expect(copy).toBeVisible();
  // 付けている途中では消えない
  await expect(start).toBeVisible();
  await page.reload();
  await expect(copy).toBeVisible();
  await expect(start).toBeHidden();
});

test("新着：スマホでも最初の見本が1画面目に見える", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("new/");
  const box = await page.locator(".card").first().boundingBox();
  expect(box?.y ?? 9999).toBeLessThan(812);
});
