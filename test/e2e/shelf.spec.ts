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

test("見本の詳細：別の色で並べ、気に入った色をそのまま着せられる", async ({ page }) => {
  await page.goto("parts/card/cd15/");
  const box = page.getByRole("region", { name: "別の色で見る" });
  await expect(box.locator("dc-item")).toHaveCount(6);
  const main = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue("--dc-main"));
  expect(await main()).toBe("");
  const b = box.getByRole("button", { name: /この色にする/ }).first();
  await b.click();
  await expect(b).toHaveAttribute("aria-pressed", "true");
  expect(await main()).toContain("light-dark(");
});

test("探す：言葉が空のあいだは分類の一覧を出し、入れると隠す", async ({ page }) => {
  await page.goto("search/");
  const browse = page.getByRole("navigation", { name: "分類から選ぶ" });
  await expect(browse.getByRole("link", { name: /^ヒーロー/ })).toBeVisible();
  await page.getByRole("searchbox").fill("ボタン");
  await expect(browse).toBeHidden();
});

test("新着：スマホでも最初の見本が1画面目に見える", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("new/");
  const box = await page.locator(".card").first().boundingBox();
  expect(box?.y ?? 9999).toBeLessThan(812);
});

test("小さな絵：カードから、単体で開ける SVG ファイルを保存できる", async ({ page }) => {
  await page.goto("deco/spot/");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "SVG を保存 08-07-02", exact: true }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("08-07-02.svg");
  const res = await page.request.get("svg/08-07-02.svg");
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  // 画像として読み込めれば、ほかの道具でも開ける形になっている
  const width = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img.naturalWidth;
  }, res.url());
  expect(width).toBe(480);
});
