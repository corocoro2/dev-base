import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("言葉で探す", () => {
  test("分類の名前・見本の中の文字・ひらがなで探せて、言葉は URL に残る", async ({ page }) => {
    await page.goto("search/");
    const input = page.getByRole("searchbox", { name: "探す言葉" });
    await expect(page.locator(".card:visible")).toHaveCount(0);

    await input.fill("ぼたん");
    await expect(page.locator("[data-search-count]")).toHaveText(/^\d+件$/);
    await expect(page.locator("#bt01")).toBeVisible();
    await expect(page).toHaveURL(/\?q=%E3%81%BC%E3%81%9F%E3%82%93$/);

    // 空白で区切ると、すべてを含むものだけ
    await input.fill("パスワード 表示");
    await expect(page.locator("#in07")).toBeVisible();
    await expect(page.locator("#lgn01")).toBeHidden(); // 「パスワード」だけを含む

    await input.fill("該当しない言葉ぬぬぬ");
    await expect(page.locator("[data-search-count]")).toContainText("見つかりませんでした");
    await expect(page.locator(".card:visible")).toHaveCount(0);
  });

  test("別の呼び名で探せて、名前の合う分類が先頭に来る。分類で絞ると URL に残る", async ({
    page,
  }) => {
    await page.goto("search/?q=ダイアログ");
    await expect(page.locator("#mo01")).toBeVisible();
    await expect(page.locator("[data-all-sec]:visible h2").first()).toHaveText("モーダル");

    await page.goto("search/?q=予約");
    const cats = page.getByRole("group", { name: "分類で絞る" });
    const cal = cats.getByRole("button", { name: /^カレンダー/ });
    await cal.click();
    await expect(cal).toBeFocused();
    await expect(cal).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-all-sec]:visible")).toHaveCount(1);
    await expect(page).toHaveURL(/&c=calendar$/);
    await page.reload();
    await expect(page.locator("[data-all-sec]:visible")).toHaveCount(1);
    await cats.getByRole("button", { name: /^すべて/ }).click();
    await expect(page.locator("[data-all-sec]:visible").nth(1)).toBeVisible();
    await expect(page).not.toHaveURL(/c=/);
  });

  test("名前や呼び名が同じ見本が先頭に来る。語尾が違っても探せて、無い言葉には近い言葉を出す", async ({
    page,
  }) => {
    await page.goto("search/?q=パン");
    await expect(page.locator(".card:visible").first()).toHaveAttribute("data-names", /ぱん\|/);
    await page.goto("search/?q=モーダルウィンドウ");
    await expect(page.locator("#mo01")).toBeVisible();
    await page.goto("search/?q=ハンバーガー");
    await expect(page.locator(".card:visible").first()).toHaveId(/^(mn02|ck14)$/);
    await page.goto("search/?q=トーストー通知ぬ");
    const near = page.locator("[data-search-near]");
    await expect(near).toBeVisible();
    await near.getByRole("button").first().click();
    await expect(page.locator(".card:visible").first()).toBeVisible();
    await expect(near).toBeHidden();
  });

  test("URL の言葉で開ける。例の言葉を押しても探せる", async ({ page }) => {
    await page.goto("search/?q=ループ");
    await expect(page.getByRole("searchbox", { name: "探す言葉" })).toHaveValue("ループ");
    await expect(page.locator("#ld02")).toBeVisible();

    await page.goto("search/");
    await page.locator("[data-search-hint]", { hasText: "ダーク" }).click();
    await expect(page.locator("[data-mode=swatch] .card:visible").first()).toBeVisible();
  });

  test("番号で移動の欄に言葉を入れると、探すページへ行く @desktop", async ({ page }) => {
    await page.goto("./");
    await page.keyboard.press("/");
    const input = page.getByRole("textbox", { name: "番号か言葉" });
    await input.fill("トースト");
    await input.press("Enter");
    await expect(page).toHaveURL(/search\/\?q=/);
    await expect(page.locator("#to01")).toBeVisible();
  });

  test("中身は出した見本の分だけ取り寄せる。動きと星も効く @desktop", async ({ page }) => {
    const got: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "fetch") got.push(new URL(r.url()).pathname);
    });
    await page.goto("search/");
    await expect(page.locator("dc-item")).toHaveCount(0);
    expect(got).toEqual([]);

    await page.goto("search/?q=ld02");
    await expect(page.locator("#ld02 dc-item[data-playing]")).toBeVisible();
    expect(await page.locator("#ld02 dc-item").evaluate((e) => !!e.shadowRoot)).toBe(true);
    expect(new Set(got).size).toBe(got.length); // 1つの分類は1回だけ

    const star = page.locator("#ld02 [data-fav]");
    await star.click();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator("#ld02 [data-fav]")).toHaveAttribute("aria-pressed", "true");
  });

  test("取り寄せに失敗しても、名前から見本を開ける @desktop", async ({ page }) => {
    await page.goto("search/");
    await page.route("**/motion/loading/", (r) => r.abort());
    await page.getByRole("searchbox", { name: "探す言葉" }).fill("ld02");
    await expect(page.locator("#ld02")).toContainText("読み込めませんでした");
    await expect(page.locator("#ld02 .no a")).toHaveAttribute("href", /motion\/loading\/ld02\/$/);
  });

  test("探した見本を1件ずつ見せられる", async ({ page }) => {
    await page.goto("search/?q=トースト");
    await page.getByRole("button", { name: "1件ずつ見せる" }).click();
    await expect(page.getByRole("group", { name: "見せるモード" })).toContainText("1 / ");
    await page.keyboard.press("Escape");
  });

  test("アクセシビリティ", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("search/?q=カード");
    await expect(page.locator("#cd01 dc-item")).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
});
