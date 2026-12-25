import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("見本帳", () => {
  test("送られた URL の見本だけを実物で並べ、送った人の色の組で見せる", async ({ page }) => {
    await page.goto("book/#v=1&f=bt04.cd02.fl03.zz999&d=dm03");
    await expect(page.locator("[data-book-from]")).toHaveText("送られてきた見本");
    await expect(page.locator(".card:visible")).toHaveCount(3);
    await expect(page.locator("#bt04")).toBeVisible();
    await expect(page.locator("#fl03")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "ボタン" })).toBeVisible();
    await expect(page.locator("section[data-all-sec]:visible")).toHaveCount(3);
    const main = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--dc-main"),
    );
    expect(main).not.toBe("");
    // 色の組は読み込んだら URL から外す。見本の番号は残す（再読み込みでも同じものが出る）
    expect(new URL(page.url()).hash).toBe("#v=1&f=bt04.cd02.fl03.zz999");
  });

  test("媒体を Web にしていても、紙の見本も出す", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("media:v1", "web"));
    await page.goto("book/#v=1&f=fl03");
    await expect(page.locator("#fl03")).toBeVisible();
  });

  test("お気に入りに取り込める", async ({ page }) => {
    await page.goto("book/#v=1&f=bt04.cd02");
    await page.getByRole("link", { name: "お気に入りに取り込む" }).click();
    const box = page.getByRole("region", { name: "共有されたお気に入り" });
    await expect(box).toContainText("見本 2件");
    await box.getByRole("button", { name: "この内容に置き換える" }).click();
    await expect(page.locator("[data-list=fav] li")).toHaveCount(2);
  });

  test("URL が無いときはお気に入りを並べ、空なら案内を出す", async ({ page }) => {
    await page.goto("book/");
    await expect(page.locator("[data-book-empty]")).toBeVisible();
    await expect(page.locator(".card:visible")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "1件ずつ見せる" })).toBeHidden();

    await page.evaluate(() => localStorage.setItem("fav:v1", JSON.stringify(["c01", "bt04"])));
    await page.reload();
    await expect(page.locator("[data-book-from]")).toHaveText("お気に入り");
    await expect(page.locator(".card:visible")).toHaveCount(2);
    await expect(page.getByRole("link", { name: "画面に組んで見る" })).toBeVisible();
    await expect(page.getByRole("link", { name: "お気に入りに取り込む" })).toBeHidden();
  });

  test("1件ずつ見せる：選ばれた見本だけを送る", async ({ page }) => {
    await page.goto("book/#v=1&f=bt04.cd02.fl03");
    await page.getByRole("button", { name: "1件ずつ見せる" }).click();
    const bar = page.getByRole("group", { name: "見せるモード" });
    await expect(bar).toContainText("1 / 3");
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator(".card[data-on]")).toHaveAttribute("id", "fl03");
    await page.keyboard.press("Escape");
    await expect(bar).toBeHidden();
  });

  test("印刷では操作の部品を出さず、見本だけを並べる", async ({ page }) => {
    await page.goto("book/#v=1&f=bt04.cd02");
    await expect(page.getByRole("button", { name: "印刷・PDF にする" })).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("body > header.bar")).toBeHidden();
    await expect(page.locator(".fav").first()).toBeHidden();
    await expect(page.getByRole("button", { name: "印刷・PDF にする" })).toBeHidden();
    await expect(page.locator(".card:visible")).toHaveCount(2);
    await expect(page.locator(".card dc-item:visible")).toHaveCount(2);
  });

  for (const scheme of ["light", "dark"] as const)
    test(`アクセシビリティ（${scheme}）`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto("book/#v=1&f=c05.bt04.cd02.hd01.fl03.to01.ld02&d=dm03");
      await expect(page.locator("[data-pick] [data-later]")).toHaveCount(0);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
});
