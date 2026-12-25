import { expect, test } from "@playwright/test";

// 見本の紙が、決めた mm の幅で出る（1mm の大きさは画面に合わせて変えられる）
for (const [path, mm] of [
  ["print/name-card/nc01/", 91],
  ["print/name-card/nc13/", 55],
  ["print/postcard/hk01/", 100],
  ["print/flyer/fl01/", 210],
] as const)
  test(`${path} を実際の大きさで出す`, async ({ page }) => {
    await page.goto(path);
    const width = () =>
      page.evaluate(() => {
        const stage = document.querySelector(".show .stage");
        const inner = [...(stage?.querySelector("dc-item")?.shadowRoot?.children ?? [])].find(
          (x) => !/^(STYLE|LINK)$/.test(x.tagName),
        );
        const el = stage?.classList.contains("sheet") ? stage : inner;
        return el?.getBoundingClientRect().width ?? 0;
      });
    const before = await width();
    const button = page.getByRole("button", { name: "実際の大きさ" });
    await button.click();
    await page.getByText("画面に合わせる", { exact: true }).click();
    await page.getByRole("slider", { name: "1mm の大きさ" }).fill("5");
    await expect.poll(width).toBeGreaterThan(mm * 5 - 2);
    expect(await width()).toBeLessThan(mm * 5 + 2);
    // ページは横にはみ出さない（枠の中で送る）
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await button.click();
    expect(Math.abs((await width()) - before)).toBeLessThan(2);
  });
