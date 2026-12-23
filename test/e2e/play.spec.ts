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
    expect(all).toHaveLength(11);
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

// 指で触る端末だけの確かめ。本物の指の動き（スクロールの横取りも起きる）を CDP で送る
test.describe("指でつかむ・傾ける @mobile", () => {
  // Chrome も傾きの許可を尋ねる。許可の画面を持たないブラウザで試すので、許可した状態から始める
  test.use({ permissions: ["accelerometer", "gyroscope"] });

  const center = async (page: Page, name: string) => {
    const b = await page.getByRole("link", { name, exact: true }).boundingBox();
    if (!b) throw new Error("部品が見えない");
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  test("部品を縦に引いてもスクロールに取られず、2本の指で2つ同時に持てる", async ({ page }) => {
    await page.goto("./");
    await moved(page);
    await settled(page);
    const url = page.url();
    const cdp = await page.context().newCDPSession(page);
    const a = await center(page, "動き");
    const b = await center(page, "色");
    const at = (k: number) => [
      { id: 1, x: a.x + (90 - a.x) * k, y: a.y + (150 - a.y) * k },
      { id: 2, x: b.x + (300 - b.x) * k, y: b.y + (150 - b.y) * k },
    ];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (let i = 1; i <= 16; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 16) });
      await page.waitForTimeout(16);
    }
    for (const name of ["動き", "色"])
      await expect.poll(async () => (await center(page, name)).y).toBeLessThan(200);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settled(page);
    expect(page.url()).toBe(url);
    await expect(page.locator("[data-held]")).toHaveCount(0);
  });

  test("指で軽く押すと、その分類へ移る", async ({ page }) => {
    await page.goto("./");
    await moved(page);
    await settled(page);
    const p = await center(page, "動き");
    await page.touchscreen.tap(p.x, p.y);
    await expect(page).toHaveURL(/\/motion\/$/);
  });

  test("部品のないところからは、いつもどおりスクロールできる", async ({ page }) => {
    await page.goto("./");
    await moved(page);
    await settled(page);
    const cdp = await page.context().newCDPSession(page);
    const y = 700;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 30, y }] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: 30, y: y - i * 30 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  });

  test("端末を傾けると傾けた側へ転がり、止めると元の向きに落ちる", async ({ page }) => {
    await page.goto("./");
    await moved(page);
    await settled(page);
    const tilt = page.locator("[data-play-tilt]");
    const mean = async (k: "x" | "y") =>
      (await spots(page)).reduce((n, p) => n + p[k] / (k === "x" ? p.w : p.h), 0) / 11;
    const lean = (beta: number, gamma: number) =>
      page.evaluate(
        ([b, g]) => {
          for (let i = 0; i < 30; i++)
            dispatchEvent(new DeviceOrientationEvent("deviceorientation", { beta: b, gamma: g }));
        },
        [beta, gamma] as const,
      );
    await tilt.click();
    await expect(tilt).toHaveAttribute("aria-pressed", "true");
    await lean(20, 70);
    await expect.poll(() => mean("x")).toBeGreaterThan(0.58);
    await settled(page);
    const right = await mean("x");
    // 見出しの段差に引っかかる部品があり、止まる場所は毎回ちがう。右に傾けたときとの差で見る
    await lean(20, -70);
    await expect.poll(() => mean("x")).toBeLessThan(right - 0.2);
    // 逆さにすると上にたまり、舞台の外へは出ない
    await lean(-80, 0);
    await expect.poll(() => mean("y")).toBeLessThan(0.4);
    for (const p of await spots(page)) expect(p.y).toBeGreaterThan(0);
    await tilt.click();
    await expect(tilt).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => mean("y")).toBeGreaterThan(0.5);
  });

  test("傾きの利用を断られたら、そう伝えて元のまま遊べる", async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(DeviceOrientationEvent, { requestPermission: async () => "denied" });
    });
    await page.goto("./");
    await moved(page);
    const tilt = page.locator("[data-play-tilt]");
    await tilt.click();
    await expect(tilt).toHaveText("傾きの利用が許可されていません");
    await expect(tilt).toHaveAttribute("aria-pressed", "false");
    await expect(tilt).toBeEnabled();
  });

  test("センサーのない端末では、使えないと伝える", async ({ page }) => {
    await page.goto("./");
    await moved(page);
    const tilt = page.locator("[data-play-tilt]");
    await tilt.click();
    await expect(tilt).toHaveText("この端末では傾きを使えません", { timeout: 4000 });
    await expect(tilt).toHaveAttribute("aria-pressed", "false");
  });
});
