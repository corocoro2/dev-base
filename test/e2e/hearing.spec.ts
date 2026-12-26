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
  // 引き継ぐもので聞くので、ロゴ・写真・文章は別に聞かない
  await expect(page.locator('[data-toc="keep"]')).toBeVisible();
  await expect(page.locator('[data-toc="logo"]')).toBeHidden();
  // 残りをまとめて不要にする
  await page.locator('[data-jump="pages"]').click();
  const sec = page.locator('[data-hq="pages"]');
  await sec.locator('[data-each="price"][data-to="y"]').click();
  await sec.getByRole("button", { name: "残りはすべて不要にする" }).click();
  await expect(sec.locator('[data-each="price"][data-to="y"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(sec.locator('[data-each="faq"][data-to="n"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // 飛ばす
  await page.locator('[data-jump="feature"]').click();
  await page
    .locator('[data-hq="feature"]')
    .getByRole("button", { name: "この案件では不要" })
    .click();
  await expect(page.locator('[data-toc="feature"]')).toHaveAttribute("data-s", "n");
  expect(page.url()).toContain("feature.n");
});

test("書いた文章は URL に入らず、送った URL から答えが戻る", async ({ page }) => {
  await page.goto("hearing/web/");
  await page.getByRole("button", { name: "全部" }).click();
  await page.getByRole("button", { name: "作り直す" }).click();
  await page.locator('[data-jump="pain"]').click();
  await page.locator('[data-hq="pain"] textarea').fill("サンプル商店 03-0000-0000");
  const url = page.url();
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

test("見本で選ぶ質問は8つから。残りは押すと出て、選ぶとお気に入りにも入る", async ({ page }) => {
  await page.goto("hearing/flyer/");
  await page.locator('[data-jump="layout"]').click();
  const box = page.locator('[data-hq="layout"] .items').first();
  await expect(box.locator(".card:visible")).toHaveCount(8);
  await box.getByRole("button", { name: /^ほかの見本も見る/ }).click();
  expect(await box.locator(".card:visible").count()).toBeGreaterThan(8);
  await box.locator("[data-hear-pick]").first().click();
  await expect(box.locator("[data-fav]").first()).toHaveAttribute("aria-pressed", "true");
  expect(page.url()).toContain("layout.d.");
});

test("続きを聞くとき、答えた質問をもう一度聞かない", async ({ page }) => {
  await page.goto("hearing/web/");
  await page.getByRole("button", { name: "新しく作る" }).click();
  await expect(page.getByRole("heading", { level: 2, name: /主な目的/ })).toBeVisible();
  await page.getByRole("button", { name: "採用" }).click();
  // 読み込み直すと、まだ答えていない質問から
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: /どんな人/ })).toBeVisible();
  await page.locator('[data-jump="summary"]').click();
  await page.getByRole("button", { name: /^続けて残り\d+問を聞く/ }).click();
  const seen: string[] = [];
  for (let i = 0; i < 14; i++) {
    const id = await page.locator("section[data-hq]:visible").getAttribute("data-hq");
    if (id === "summary") break;
    seen.push(id ?? "");
    await page.locator("section[data-hq]:visible").getByRole("button", { name: "次へ" }).click();
  }
  expect(seen).not.toContain("kind");
  expect(seen).not.toContain("goal");
  expect(new Set(seen).size).toBe(seen.length);
  expect(seen).toContain("logo");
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
