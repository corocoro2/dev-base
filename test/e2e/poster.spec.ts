import { expect, test } from "@playwright/test";
import { DECISIONS } from "../../src/lib/poster";

test("9つの決めごとのどの組み合わせ（512通り）でも、文字が紙からはみ出さず重ならない", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("poster/");
  await page.evaluate(() => document.fonts.ready);
  const bad = await page.evaluate((all) => {
    const sheet = document.querySelector<HTMLElement>("[data-sheet]");
    if (!sheet) return ["紙がない"];
    const out: string[] = [];
    const blocks = [".title", ".lead", ".side", ".badge", ".note"];
    for (let m = 0; m < 2 ** all.length; m++) {
      const on = all.filter((_, i) => m & (1 << i));
      sheet.dataset.on = on.join(" ");
      const p = sheet.getBoundingClientRect();
      const boxes = blocks.map((q) => {
        const rs = [...sheet.querySelectorAll(`${q} [data-f]`)].map((e) =>
          e.getBoundingClientRect(),
        );
        return {
          l: Math.min(...rs.map((r) => r.left)),
          t: Math.min(...rs.map((r) => r.top)),
          r: Math.max(...rs.map((r) => r.right)),
          b: Math.max(...rs.map((r) => r.bottom)),
        };
      });
      boxes.forEach((a, i) => {
        if (a.l < p.left - 1 || a.t < p.top - 1 || a.r > p.right + 1 || a.b > p.bottom + 1)
          out.push(`はみ出し ${blocks[i]}: ${on.join(" ")}`);
        boxes.slice(i + 1).forEach((b, j) => {
          const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
          const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
          if (w > 2 && h > 3)
            out.push(`重なり ${blocks[i]} と ${blocks[i + 1 + j]}: ${on.join(" ")}`);
        });
      });
    }
    return out;
  }, DECISIONS);
  expect(bad).toEqual([]);
});

test("スクロールで決めごとが1つずつ増え、ボタンで外せる", async ({ page }) => {
  await page.goto("poster/");
  const sheet = page.locator("[data-sheet]");
  await expect(sheet).toHaveAttribute("data-on", DECISIONS.join(" "));
  const to = (n: number) =>
    page.locator(`[data-step="${n}"]`).evaluate((el) => {
      const r = el.getBoundingClientRect();
      const line = innerWidth <= 820 ? 0.8 : 0.55;
      scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight * line);
    });
  await to(1);
  await expect(sheet).toHaveAttribute("data-on", "");
  await to(4);
  await expect(sheet).toHaveAttribute("data-on", "space size font");
  await to(DECISIONS.length + 2);
  await expect(sheet).toHaveAttribute("data-on", DECISIONS.join(" "));
  const color = page.locator('[data-decide="color"]');
  await color.click();
  await expect(color).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-decide-count]")).toHaveText("8");
});

test("ゆずを入れると増え、すべて停止で湯が止まる", async ({ page }) => {
  await page.goto("poster/");
  const add = page.locator("[data-yuzu-add]");
  const water = page.locator('[data-water="2"]');
  const before = await page.locator(".yuzu").count();
  await add.click();
  await expect(page.locator(".yuzu")).toHaveCount(before + 1);
  const d = await water.getAttribute("d");
  await expect.poll(() => water.getAttribute("d")).not.toBe(d);
  await page.locator("#stop-all").click();
  await expect(add).toBeDisabled();
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  const stopped = await water.getAttribute("d");
  await page.waitForTimeout(300);
  expect(await water.getAttribute("d")).toBe(stopped);
});
