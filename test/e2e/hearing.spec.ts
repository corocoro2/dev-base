import { expect, test } from "@playwright/test";

test("用途を選ぶと、1問ずつ聞いて、不要にした質問の続きは出ない", async ({ page }) => {
  await page.goto("hearing/");
  await page.getByRole("link", { name: /ホームページ/ }).click();
  await expect(
    page.getByRole("heading", { level: 2, name: "新しく作りますか、作り直しますか" }),
  ).toBeVisible();
  // 初めは6問だけ。「全部」にすると残りも聞く
  await expect(page.locator("[data-toc]:not([hidden])")).toHaveCount(7);
  await page.getByRole("button", { name: "全部" }).click();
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
  await page.getByRole("button", { name: "全部" }).click();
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

test("まず6問で終えてまとめが出て、続けて残りを聞ける。答えは文章でもコピーできる @desktop", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("hearing/web/");
  await page.getByRole("button", { name: "作り直す" }).click();
  // 1つ選ぶ質問は自分で次へ進む。進んでから残り5問を送る
  await expect(page.getByRole("heading", { level: 2, name: /主な目的/ })).toBeVisible();
  for (let i = 0; i < 5; i++)
    await page.locator("section[data-hq]:visible").getByRole("button", { name: "次へ" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "まとめ" })).toBeVisible();
  await page.getByRole("button", { name: /^続けて残り\d+問を聞く/ }).click();
  await expect(page.getByRole("button", { name: "全部" })).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-toc="pain"] a').click();
  await page.locator('[data-hq="pain"] textarea').fill("写真が古い");
  await page.locator('[data-jump="summary"]').click();
  await expect(page.locator("[data-hear-more]")).toBeHidden();
  await page.getByRole("button", { name: "URL をコピー" }).click();
  await expect(page.locator("[data-hear-note]")).toContainText("URL をコピーしました");
  await page.getByRole("button", { name: "答えを文章でコピー" }).click();
  await expect(page.locator("[data-hear-note]")).toContainText("書き込んだ文章も入っています");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("写真が古い");
  expect(text).toContain("→ 作り直す");
});
