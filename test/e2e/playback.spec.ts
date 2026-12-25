import { expect, type Page, test } from "@playwright/test";

const state = (page: Page, id: string) =>
  page.evaluate((id) => {
    const host = document.querySelector(`dc-item[data-id="${id}"]`);
    const el = host?.shadowRoot?.querySelector("*:not(link):not(style)");
    return el ? getComputedStyle(el).animationPlayState : "none";
  }, id);

test.describe("見本の隔離と再生制御 @xbrowser", () => {
  test("Declarative Shadow DOM で隔離される", async ({ page }) => {
    await page.goto("lab/isolation/");
    const hasRoot = await page.evaluate(
      () => !!document.querySelector('dc-item[data-id="leak"]')?.shadowRoot,
    );
    expect(hasRoot).toBe(true);
    // 中の CSS が外に漏れない
    await expect(page.locator("#outside")).not.toHaveCSS("color", "rgb(180, 0, 0)");
    // 中の CSS は中では効く
    const inner = await page.evaluate(() => {
      const p = document.querySelector('dc-item[data-id="leak"]')?.shadowRoot?.querySelector("p");
      return p ? getComputedStyle(p).color : "";
    });
    expect(inner).toBe("rgb(180, 0, 0)");
  });

  test("画面内の見本だけ再生し、画面外は止まっている", async ({ page }) => {
    await page.goto("lab/isolation/");
    await expect(page.locator('dc-item[data-id="spin"]')).toHaveAttribute("data-playing", "");
    expect(await state(page, "spin")).toBe("running");
    await expect(page.locator('dc-item[data-id="far"]')).not.toHaveAttribute("data-playing", "");
    expect(await state(page, "far")).toBe("paused");
  });

  test("すべて停止で影の中の動きも止まり、再読み込み後も保たれる", async ({ page }) => {
    await page.goto("lab/isolation/");
    await expect(page.locator('dc-item[data-id="spin"]')).toHaveAttribute("data-playing", "");
    await page.locator("#stop-all").click();
    await expect(page.locator("#stop-all")).toHaveAttribute("aria-pressed", "true");
    expect(await state(page, "spin")).toBe("paused");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-paused", "");
    expect(await state(page, "spin")).toBe("paused");
  });

  test("視差効果を減らす設定では自動再生しない", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("lab/isolation/");
    await page.waitForTimeout(300);
    expect(await page.locator("dc-item[data-playing]").count()).toBe(0);
    expect(await state(page, "spin")).toBe("paused");
  });
});

test.describe("動きの見本の再生方法 @xbrowser", () => {
  const opacity = (page: Page, id: string) =>
    page.evaluate((id) => {
      const el = document
        .querySelector(`dc-item[data-id="${id}"]`)
        ?.shadowRoot?.querySelector(".c");
      return el ? Number(getComputedStyle(el).opacity) : -1;
    }, id);

  test("1回だけの見本は、もう一度ボタンで最初から再生される", async ({ page }) => {
    await page.goto("motion/appear/");
    const item = page.locator('dc-item[data-id="ap01"]');
    await expect(item).toHaveAttribute("data-playing", "");
    await page.waitForTimeout(700);
    expect(await opacity(page, "ap01")).toBe(1);
    await page.locator('[data-replay="ap01"]').click();
    // 再生し直した直後は透明に近いところから始まる
    await expect.poll(() => opacity(page, "ap01")).toBeLessThan(1);
    await expect.poll(() => opacity(page, "ap01")).toBe(1);
  });

  test("ホバーの見本は画面内で自動の実演が付く", async ({ page }) => {
    await page.goto("motion/hover/");
    await expect(page.locator('dc-item[data-id="hv01"]')).toHaveAttribute("data-demo", "", {
      timeout: 4000,
    });
  });

  test("視差効果を減らす設定では、1回だけの見本は完成形で止まって見える", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(new URL("motion/appear/", test.info().project.use.baseURL).href);
    await page.waitForTimeout(300);
    expect(await opacity(page, "ap01")).toBe(1);
    await expect(page.locator('dc-item[data-id="ap01"]')).not.toHaveAttribute("data-playing", "");
    await ctx.close();
  });
});

test("押して切り替わる見本も、一覧で自動で実演する @desktop", async ({ page }) => {
  await page.goto("motion/click/");
  const state = (id: string, sel: string, prop: "checked" | "open") =>
    page.evaluate(
      ([id, sel, prop]) => {
        const root = document.querySelector(`dc-item[data-id="${id}"]`)?.shadowRoot;
        return Boolean(Reflect.get(root?.querySelector(sel) ?? {}, prop));
      },
      [id, sel, prop] as const,
    );
  await page.locator('dc-item[data-id="ck07"]').scrollIntoViewIfNeeded();
  await expect.poll(() => state("ck07", "input", "checked"), { timeout: 8000 }).toBe(true);
  await expect.poll(() => state("ck07", "input", "checked"), { timeout: 8000 }).toBe(false);
  await page.locator('dc-item[data-id="ck12"]').scrollIntoViewIfNeeded();
  await expect.poll(() => state("ck12", "details", "open"), { timeout: 8000 }).toBe(true);
  // 人が押したあとは、しばらくそのまま
  await page.locator('dc-item[data-id="ck14"] .mb').click();
  const now = await state("ck14", "input", "checked");
  await page.mouse.move(0, 0);
  await page.waitForTimeout(3600);
  expect(await state("ck14", "input", "checked")).toBe(now);
});

test("横に送る見本も、自動で横へ動く @desktop", async ({ page }) => {
  await page.goto("motion/scroll/");
  const box = page.locator('dc-item[data-id="sc08"]');
  await box.scrollIntoViewIfNeeded();
  await expect
    .poll(() => box.evaluate((e) => e.shadowRoot?.querySelector("[data-scroller]")?.scrollLeft), {
      timeout: 8000,
    })
    .toBeGreaterThan(20);
});
