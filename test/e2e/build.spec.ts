import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("近いページから始め、形・色・動きを替えて、1つ戻せる", async ({ page }) => {
  await page.goto("build/");
  await page.getByRole("button", { name: /^町のパン屋/ }).click();
  const hero = page.locator('[data-b-part="hero"] > dc-item');
  await expect(hero.locator("h1")).toBeVisible();
  const before = await hero.locator("h1").textContent();
  // 形を替えると、左のページがすぐ替わる
  await page.locator("[data-b-use]").nth(1).click();
  await expect(page.locator("[data-b-use]").nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(hero.locator("h1,h2").first()).not.toHaveText(before ?? "");
  await page.getByRole("button", { name: "1つ戻す" }).click();
  await expect(hero.locator("h1")).toHaveText(before ?? "");
  // 区画を足して、外す
  await page.locator('[data-b-add="price"]').click();
  await expect(page.locator('[data-b-part="price"]')).toHaveCount(1);
  await page.getByRole("button", { name: "× 外す" }).click();
  await expect(page.locator('[data-b-part="price"]')).toHaveCount(0);
  // 色
  const main = () =>
    page
      .locator("[data-b-page]")
      .evaluate((el) => (el as HTMLElement).style.getPropertyValue("--dc-main"));
  const was = await main();
  await page.getByRole("tab", { name: "色と書体" }).click();
  await page.locator('[data-b-scheme][aria-pressed="false"]').nth(1).click();
  await expect.poll(main).not.toBe(was);
  // 動き
  await page.getByRole("tab", { name: "動き" }).click();
  await page.getByRole("button", { name: "下から" }).click();
  await expect(page.getByRole("button", { name: "下から" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const box = await new AxeBuilder({ page }).include("[data-build]").analyze();
  expect(box.violations.map((v) => `${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
});

test("名前・見出し・写真を入れると載り、URL には入らない", async ({ page }) => {
  await page.goto("build/");
  await page.getByRole("button", { name: /^町のパン屋/ }).click();
  await page.getByRole("tab", { name: "言葉と写真" }).click();
  await page.getByLabel("お店・会社の名前").fill("ひなた製パン");
  await expect(page.locator('[data-b-part="header"] > dc-item')).toContainText("ひなた製パン");
  await page.getByLabel("見出し（改行できます）").fill("あさいちばんの\nパンがあります");
  const hero = page.locator('[data-b-part="hero"] > dc-item');
  await expect(hero).toContainText("パンがあります");
  await page
    .locator("[data-b-photo]")
    .first()
    .setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG });
  await expect(hero.locator("img")).toHaveCount(1);
  // 形を替えても、見出しは引き継ぐ
  await page.getByRole("tab", { name: "形" }).click();
  await page.locator("[data-b-use]").nth(1).click();
  await expect(hero).toContainText("パンがあります");
  // 同じ言葉を重ねた題字にも、どの層にも入る
  await page.locator('[data-b-use="hr24"]').click();
  await expect(hero.locator("h2 > span").first()).toContainText("パンがあります");
  await expect(hero.locator("h2 > span").last()).toContainText("パンがあります");
  // 長い見出しでも、下の説明に重ならない
  const gap = () =>
    hero.evaluate((el) => {
      const q = (s: string) => el.shadowRoot?.querySelector(s)?.getBoundingClientRect();
      const [a, b] = [q("h2 > span:last-child"), q("p")];
      return a && b ? b.top - (a.bottom - a.height * 0.18) : -1;
    });
  await expect.poll(gap).toBeGreaterThan(-4);
  await page.getByRole("tab", { name: "渡す" }).click();
  await page.getByRole("button", { name: "URLをコピー" }).click();
  const link = await page.locator("[data-b-link]").inputValue();
  expect(link).toContain("web-top~blocks~");
  expect(decodeURIComponent(link)).not.toContain("ひなた");
  expect(link.length).toBeLessThan(700);
  // 受け取った側：同じ形で開き、名前は入っていない
  const other = await page.context().browser()?.newPage();
  if (!other) throw new Error("ページを開けない");
  await other.goto(link);
  await expect(other.locator('[data-b-part="hero"] > dc-item')).toBeVisible();
  await expect(other.locator("[data-b-page]")).not.toContainText("ひなた製パン");
  await other.close();
});

test("回線が遅く、ページが出る前に言葉の欄を開いても、あとから欄がそろう", async ({ page }) => {
  await page.route("**/build/data/**", async (route) => {
    await new Promise((ok) => setTimeout(ok, 1200));
    await route.continue();
  });
  await page.goto("build/");
  await page.getByRole("button", { name: /^町のパン屋/ }).click();
  await page.getByRole("tab", { name: "言葉と写真" }).click();
  const name = page.getByLabel("お店・会社の名前");
  await name.fill("ひなた製パン");
  await expect(page.getByLabel("見出し（改行できます）")).toBeVisible();
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("ひなた製パン");
  await expect(page.locator('[data-b-part="header"] > dc-item')).toContainText("ひなた製パン");
});

test("案を分けて残し、大きく見ると中の部品に触れる", async ({ page }) => {
  await page.goto("build/");
  await page.getByRole("button", { name: /^美容室/ }).click();
  await expect(page.locator('[data-b-part="hero"]')).toBeVisible();
  await page.getByRole("button", { name: "＋ 別の案も作る" }).click();
  await page.getByRole("button", { name: "× 外す" }).click();
  await expect(page.locator('[data-b-part="hero"]')).toHaveCount(0);
  await page.getByRole("button", { name: "案1" }).click();
  await expect(page.locator('[data-b-part="hero"]')).toHaveCount(1);
  await page.getByRole("button", { name: "大きく見て触る" }).click();
  await expect(page.locator('[data-b-part="hero"] > dc-item')).not.toHaveAttribute("inert", "");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "大きく見て触る" })).toBeFocused();
  // 開き直すと続きから
  await page.reload();
  await page.getByRole("button", { name: "前の続きから" }).click();
  await expect(page.getByRole("button", { name: "案2" })).toBeVisible();
});

test("ヒアリングで選んだページに合わせて区画が並ぶ", async ({ page }) => {
  await page.goto("hearing/web/");
  await page.locator('[data-jump="pages"]').click();
  const sec = page.locator('[data-hq="pages"]');
  await sec.locator('[data-each="price"][data-to="y"]').click();
  await sec.locator('[data-each="access"][data-to="y"]').click();
  await page.locator('[data-jump="look"]').click();
  await page.locator('[data-hq="look"] [data-hear-build]').click();
  await page.getByRole("button", { name: /^工務店/ }).click();
  await expect(page.locator("[data-b-part]")).toHaveCount(5);
  await expect(page.locator('[data-b-part="price"]')).toHaveCount(1);
  await page.goBack();
  await page.locator('[data-jump="summary"]').click();
  await expect(page.locator("[data-hear-sum]")).toContainText("案1：");
});

test("スマホ：1画面に収まり、下の札で替え、もう一度押すとたたむ", async ({ page, isMobile }) => {
  test.skip(!isMobile, "スマホの作りだけ");
  await page.goto("build/");
  await page.getByRole("button", { name: /^町のパン屋/ }).click();
  await expect(page.locator('[data-b-part="hero"] h1')).toBeVisible();
  const seen = () =>
    page.evaluate(() => {
      const out = [...document.querySelectorAll<HTMLElement>(".top button, .tabs button")].filter(
        (b) => {
          const r = b.getBoundingClientRect();
          return (
            b.checkVisibility() &&
            (r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          );
        },
      );
      const thin = [...document.querySelectorAll<HTMLElement>(".panel:not([hidden]) > *")].filter(
        (x) => x.scrollHeight > x.clientHeight + 4 && getComputedStyle(x).overflowX === "auto",
      );
      return [...out, ...thin].map((x) => x.className || x.textContent);
    });
  for (const name of ["形", "色と書体", "動き"]) {
    const tab = page.getByRole("tab", { name, exact: true });
    if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
    await expect.poll(seen).toEqual([]);
  }
  const panel = page.locator('[data-b-panel="motion"]');
  await page.getByRole("tab", { name: "動き" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("tab", { name: "動き" }).click();
  await expect(panel).toBeVisible();
  await page.getByRole("button", { name: "選び直す" }).click();
  await expect(page.locator("[data-b-start]").first()).toBeVisible();
});
