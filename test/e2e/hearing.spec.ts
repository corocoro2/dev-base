import { expect, test } from "@playwright/test";

test("用途を選ぶと、1問ずつ聞いて、不要にした質問の続きは出ない", async ({ page }) => {
  await page.goto("hearing/");
  await page.getByRole("link", { name: /ホームページ/ }).click();
  await expect(
    page.getByRole("heading", { level: 2, name: "新しく作りますか、作り直しますか" }),
  ).toBeVisible();
  // 作り直すと「困っていること」が増える
  const toc = page.locator('[data-toc="pain"]');
  await expect(toc).toBeHidden();
  await page.getByRole("button", { name: "作り直す" }).click();
  await expect(toc).toBeVisible();
  // 1つ選ぶ質問は、選ぶと次へ進む
  await expect(page.getByRole("heading", { level: 2, name: /主な目的/ })).toBeVisible();
  // 料金ページを不要にすると、料金表の形は聞かない
  await page.locator('[data-jump="pages"]').click();
  const sec = page.locator('[data-hq="pages"]');
  await sec.locator('[data-each="price"][data-to="y"]').click();
  await expect(page.locator('[data-toc="pricing"]')).toBeVisible();
  await sec.locator('[data-each="price"][data-to="n"]').click();
  await expect(page.locator('[data-toc="pricing"]')).toBeHidden();
  // 飛ばす
  await page.locator('[data-jump="logo"]').click();
  await page.locator('[data-hq="logo"]').getByRole("button", { name: "この案件では不要" }).click();
  await expect(page.locator('[data-toc="logo"]')).toHaveAttribute("data-s", "n");
  expect(page.url()).toContain("logo.n");
});

test("書いた文章は URL に入らず、送った URL から答えが戻る", async ({ page }) => {
  await page.goto("hearing/web/");
  await page.getByRole("button", { name: "作り直す" }).click();
  await page.locator('[data-jump="pain"]').click();
  await page.locator('[data-hq="pain"] textarea').fill("サンプル商店 03-0000-0000");
  await page.locator('[data-jump="color"]').click();
  await page.locator('[data-hq="color"] [data-hear-pick]').first().click();
  // 選んだ見本はお気に入りにも入る
  await expect(page.locator('[data-hq="color"] [data-fav]').first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const url = page.url();
  expect(url).toContain("color.d.");
  expect(decodeURIComponent(url)).not.toContain("サンプル");
  expect(url).not.toContain("0000");
  await page.locator('[data-jump="summary"]').click();
  const sum = page.locator("[data-hear-sum]");
  await expect(sum).toContainText("作り直す");
  await expect(sum).toContainText("サンプル商店");
  // 別の端末で開いた想定
  const other = await page.context().browser()?.newPage();
  if (!other) throw new Error("ページを開けない");
  await other.goto(url);
  await other.locator('[data-jump="summary"]').click();
  await expect(other.locator("[data-hear-sum]")).toContainText("作り直す");
  await expect(other.locator("[data-hear-sum]")).not.toContainText("サンプル商店");
  await other.close();
});

test("見せながら入力するときだけ進行メモが出る", async ({ page }) => {
  await page.goto("hearing/flyer/");
  await page.locator('[data-jump="hand"]').click();
  const memo = page.locator('[data-hq="hand"] .memo');
  await expect(memo).toBeHidden();
  await page.getByRole("button", { name: "見せながら入力する" }).click();
  await expect(memo).toBeVisible();
});
