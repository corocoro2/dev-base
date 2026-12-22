import { expect, type Page, test } from "@playwright/test";

/** 部品の中心が舞台のどこにあるか */
const spots = (page: Page) =>
  page.evaluate(() => {
    const s = document.querySelector("[data-play]")?.getBoundingClientRect();
    return [...document.querySelectorAll(".piece")].map((e) => {
      const r = e.getBoundingClientRect();
      return {
        x: r.x + r.width / 2 - (s?.x ?? 0),
        y: r.y + r.height / 2 - (s?.y ?? 0),
        w: s?.width ?? 0,
        h: s?.height ?? 0,
      };
    });
  });
const settled = async (page: Page) => {
  let last = "";
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await spots(page));
        const same = now === last;
        last = now;
        return same;
      },
      { timeout: 15000, intervals: [500] },
    )
    .toBe(true);
};
const moved = (page: Page) =>
  expect.poll(() => page.locator(".piece").first().getAttribute("style")).toMatch(/rotate/);

test.describe("表紙の部品 @xbrowser", () => {
  test("落ちて積もり、舞台の中で止まる", async ({ page }) => {
    await page.goto("./");
    await moved(page);
    await settled(page);
    const all = await spots(page);
    expect(all).toHaveLength(10);
    for (const p of all) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(p.w);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(p.h);
    }
  });

  test("動きを減らす設定では、並んだまま動かない", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("./");
    const before = await spots(page);
    await page.waitForTimeout(1800);
    expect(await spots(page)).toEqual(before);
    await expect(page.locator("[data-play-shake]")).toBeDisabled();
  });
});

test("部品はつかんで動かせ、離してもページは移らない。押すと分類へ移る @desktop", async ({
  page,
}) => {
  await page.goto("./");
  await moved(page);
  await settled(page);
  const url = page.url();
  const ball = page.getByRole("link", { name: "動き", exact: true });
  const box = await ball.boundingBox();
  if (!box) throw new Error("部品が見えない");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, 160, { steps: 8 });
  await expect
    .poll(async () => {
      const b = await ball.boundingBox();
      return b ? b.y + b.height / 2 : 999;
    })
    .toBeLessThan(200);
  await page.mouse.up();
  await settled(page);
  expect(page.url()).toBe(url);
  await ball.click();
  await expect(page).toHaveURL(/\/motion\/$/);
});

test("すべて停止で落ちている部品も止まり、解くと続きから動く", async ({ page }) => {
  await page.goto("./");
  await moved(page);
  await page.locator("#stop-all").click();
  await page.waitForTimeout(100);
  const a = await spots(page);
  await page.waitForTimeout(400);
  expect(await spots(page)).toEqual(a);
  await page.locator("#stop-all").click();
  await page.locator("[data-play-shake]").click();
  await expect.poll(async () => JSON.stringify(await spots(page))).not.toBe(JSON.stringify(a));
});

test("着せ替えの円・並べ替えの動きのあとも、画面が正しい状態になる @desktop", async ({ page }) => {
  await page.goto("motion/attention/");
  await page.getByLabel("並べ替え").selectOption("dur");
  await page.locator(".dress summary").click();
  await page.locator('[data-dress="dm03"]').click();
  await expect(page.locator('[data-dress="dm03"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).not.toHaveAttribute("data-reveal");
  await page.keyboard.press("Escape");
  await page.locator(".fav").first().click();
  await expect(page.locator(".fx-star")).toHaveCount(0);
  await expect(page.locator("[data-fav-count]").first()).toHaveText("1");
});
