import { expect, type Page, test } from "@playwright/test";

/** 見本の中のボタンとリンクを全部押し、見本も画面も変わらなかったものを返す */
const deaf = (page: Page) =>
  page.evaluate(async () => {
    const out: string[] = [];
    for (const it of document.querySelectorAll<HTMLElement>("ol.grid dc-item")) {
      const r = it.shadowRoot;
      if (!r || it.closest("[inert]")) continue;
      const snap = () =>
        r.innerHTML +
        [...r.querySelectorAll<HTMLInputElement>("input, select, textarea")]
          .map((i) => i.value + i.checked)
          .join();
      for (const el of r.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")) {
        // いまいる所を押しても、何も変わらないのが正しい
        if (!el.isConnected || !el.checkVisibility() || el.hasAttribute("aria-current")) continue;
        // 1つだけ選ぶ並びで、もう選ばれているものも同じ
        const on = el.parentElement?.querySelectorAll('[aria-pressed="true"]').length;
        const mates = el.parentElement?.querySelectorAll("[aria-pressed]").length ?? 0;
        if (el.ariaPressed === "true" && on === 1 && mates > 1) continue;
        const name = el.ariaLabel ?? el.textContent?.trim() ?? "";
        // 電卓は 9けたで止まるので、続けて押すと変わらない所がある
        // 暗証番号は 4けたで止まる
        if (it.dataset.id === "in32" || it.dataset.id === "lgn10") continue;
        document.getElementById("live-note")?.remove();
        const was = snap();
        const y = scrollY;
        el.click();
        await new Promise((f) => setTimeout(f, 5));
        // 計算の要る見本は、初めて押したときに動きを読む
        for (let i = 0; i < 20 && was === snap() && !document.getElementById("live-note"); i++)
          await new Promise((f) => setTimeout(f, 10));
        const note = document.getElementById("live-note")?.hasAttribute("data-on");
        if (was === snap() && !note && !r.getAnimations().length && y === scrollY)
          out.push(`${it.dataset.id} ${name}`);
      }
    }
    return out;
  });

for (const path of [
  "nav/header/",
  "nav/menu/",
  "nav/sidebar/",
  "nav/pagination/",
  "nav/footer/",
  "nav/breadcrumb/",
  "parts/button/",
  "parts/input/",
  "parts/tag/",
  "parts/card/",
  "parts/calendar/",
  "page/page-form/",
  "page/page-login/",
  "page/page-admin/",
  "page/page-top/",
  "page/page-detail/",
  "page/page-list/",
  "page/page-faq/",
  "page/page-pricing/",
  "shape/layout/",
  "status/toast/",
  "status/tooltip/",
  "status/empty/",
  "section/cta/",
  "section/news/",
])
  test(`押せる見た目のものは、押すと必ず反応する ${path} @desktop`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("ol.grid dc-item").first()).toBeVisible();
    expect(await deaf(page)).toEqual([]);
  });

test("ヘッダーのメニューは、開いて、選ぶと閉じる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("nav/header/hd20/");
  const it = page.locator(".show dc-item");
  const b = it.getByRole("button", { name: "メニュー" });
  await b.click();
  await expect(b).toHaveAttribute("aria-expanded", "true");
  const menu = it.locator("#dc-nav");
  await expect(menu.getByRole("link")).toHaveText(["時刻", "運賃", "駅", "遅れ"]);
  await menu.getByRole("link", { name: "運賃" }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.locator("#live-note")).toContainText("運賃");
});

test("完成例では、ヘッダーの言葉から、そのページの区画へ動く @desktop", async ({ page }) => {
  await page.goto("examples/cafe/");
  await page.locator(".pc dc-item").first().getByRole("link", { name: "道順" }).click();
  await expect(page.locator('.pc dc-item[data-id^="acs"]')).toBeInViewport({ ratio: 0.5 });
});

test("スマホの完成例では、開いたメニューから選んだ区画の頭で止まる @mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("examples/cafe/");
  const head = page.locator(".sp dc-item").first();
  await head.getByRole("button", { name: "メニュー" }).click();
  await head.locator("#dc-nav").getByRole("link", { name: "道順" }).click();
  const top = () =>
    page.locator('.sp dc-item[data-id^="acs"]').evaluate((x) => x.getBoundingClientRect().top);
  await expect.poll(top).toBeGreaterThanOrEqual(0);
  await expect.poll(top).toBeLessThan(140);
});

test("外した条件は、元に戻せる", async ({ page }) => {
  await page.goto("parts/tag/tg09/");
  const rows = page.locator(".show dc-item li:visible");
  await expect(rows).toHaveCount(3);
  await page.locator(".show dc-item").getByRole("button", { name: "駐車場ありを外す" }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "元に戻す" }).click();
  await expect(rows).toHaveCount(3);
});

test("空の欄があると送らず、その欄へ戻す。書けば送れる", async ({ page }) => {
  await page.goto("parts/input/in36/");
  const it = page.locator(".show dc-item");
  await it.getByLabel("名前").fill("");
  await it.getByRole("button", { name: "この名前で出す" }).click();
  await expect(it.getByLabel("名前")).toBeFocused();
  await expect(page.locator("#live-note")).toContainText("まだ空です");
  await it.getByLabel("名前").fill("山野");
  await it.getByRole("button", { name: "この名前で出す" }).click();
  await expect(it.locator(".dc-done")).toBeVisible();
  await expect(it.getByRole("button", { name: "この名前で出す" })).toBeVisible();
});

test("写真の見本は、押すと大きく出て、送れて、Esc で戻る", async ({ page }) => {
  await page.goto("section/gallery/gl02/");
  await page.locator(".show dc-item .pic").nth(1).click();
  const big = page.getByRole("dialog", { name: "写真を大きく見る" });
  await expect(big).toContainText("2 / 9");
  await page.keyboard.press("ArrowRight");
  await expect(big).toContainText("3 / 9");
  await page.keyboard.press("Escape");
  await expect(big).toHaveCount(0);
});

test("見本のページから、その見本を入れて組み立てられる", async ({ page }) => {
  await page.goto("section/hero/hr22/");
  await page.getByRole("link", { name: "この見本を入れて組み立てる" }).click();
  await expect(page).toHaveURL(/build\/$/);
  await expect(page.locator('[data-b-part="hero"] dc-item')).toContainText("あずけます");
  await page.goto("print/info-block/ib14/");
  await page.getByRole("link", { name: "この見本を入れて組み立てる" }).click();
  await expect(page).toHaveURL(/build\/paper\/$/);
  await expect(page.locator(".p-back dc-item")).toHaveCount(1);
});

test("お気に入りの見本で、ページと紙を組み立てられる", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("fav:v1", '["hd20","hr20","fl22","bt05"]'));
  await page.goto("favorites/");
  await expect(page.getByRole("link", { name: "☆の見本で紙を組み立てる" })).toBeVisible();
  await page.getByRole("link", { name: "☆の見本でページを組み立てる" }).click();
  await expect(page.locator('[data-b-part="header"] dc-item')).toContainText("みなと線");
});

test("持ち帰ったヘッダーのコードでも、メニューが開く @desktop", async ({ page, context }) => {
  await page.goto("nav/header/hd20/");
  const [html, css, js] = await Promise.all(
    ["html", "css", "js"].map((k) => page.locator(`#${k}-hd20`).textContent()),
  );
  const own = await context.newPage();
  await own.setViewportSize({ width: 390, height: 700 });
  await own.setContent(`<style>${css}</style>${html}<script>${js}</script>`);
  await own.getByRole("button", { name: "メニュー" }).click();
  await expect(own.getByRole("link", { name: "運賃" })).toBeVisible();
  await own.keyboard.press("Escape");
  await expect(own.getByRole("link", { name: "運賃" })).toBeHidden();
});

test("見積もりは、数を変えると行と合計が一緒に変わる", async ({ page }) => {
  await page.goto("page/page-form/fm11/");
  const it = page.locator("main dc-item").first();
  await it.getByRole("button", { name: "名刺を増やす" }).click();
  await expect(it.locator(".r > b").first()).toHaveText("13,200円");
  await expect(it.locator(".u b")).toHaveText("52,800円");
});

test("貸し小屋の表は、見出しを押すと並び替わり、もう一度で逆になる", async ({ page }) => {
  await page.goto("page/page-list/ls14/");
  const it = page.locator("main dc-item").first();
  const first = it.locator(".r:not(.h)").first();
  await it.getByRole("button", { name: "駅から近い順" }).click();
  await expect(first).toContainText("舟の小屋");
  await it.getByRole("button", { name: "駅から近い順" }).click();
  await expect(first).toContainText("もみの家");
});

test("見本のページの下に小さく並ぶページの見本は、押すとその見本へ移る", async ({ page }) => {
  await page.goto("page/page-login/lgn01/");
  const card = page.locator(".more [data-mini]").first();
  const id = await card.getAttribute("id");
  await card.locator(".stage").click({ force: true });
  await expect(page).toHaveURL(new RegExp(`/${id}/$`));
});

test("仕掛けを読み終わる前に押しても、1回目の押しが無駄にならない", async ({ page }) => {
  await page.route(/behave/, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto("page/page-form/fm11/", { waitUntil: "domcontentloaded" });
  const item = page.locator("main dc-item").first();
  const sum = item.locator(".u b");
  const before = await sum.innerText();
  await page.waitForTimeout(600);
  await item.getByRole("button", { name: "名刺を増やす" }).click();
  await expect(sum).not.toHaveText(before);
});

test("見本のページのコードは、見本の横の同じ高さから始まる", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const path of ["motion/hover/hv10/", "parts/chart/gp06/", "color/color/c01/"]) {
    await page.goto(path);
    const show = await page.locator(".detail .show").boundingBox();
    const take = await page.locator(".detail .take").boundingBox();
    expect(Math.abs((show?.y ?? 0) - (take?.y ?? 99)), path).toBeLessThan(2);
  }
});

test("グラフは、印を外すと段が消え、名前を押すと数が変わる", async ({ page }) => {
  await page.goto("parts/chart/gp06/");
  const a = page.locator("main dc-item").first();
  await a.getByRole("checkbox", { name: "冷たい" }).uncheck();
  await expect
    .poll(async () => (await a.locator(".s2").first().boundingBox())?.height ?? 0)
    .toBe(0);
  await page.goto("parts/chart/gp09/");
  const b = page.locator("main dc-item").first();
  await b.getByRole("radio", { name: "食費" }).check();
  await expect(b.locator(".m2")).toBeVisible();
  await expect(b.locator(".m1")).toBeHidden();
});
