import { expect, test } from "@playwright/test";

const running = (id: string) =>
  `[...document.querySelectorAll('[data-bench="${id}"] .box > i')].flatMap((e) => e.getAnimations())`;

test("動き比べ：表の中が同時に動き、速さと長さを変えられる", async ({ page }) => {
  await page.goto("tempo/");
  await page.getByRole("button", { name: "1/5 の速さ" }).click();
  await page.locator('[data-bench="length"]').getByRole("button", { name: "動かす" }).click();
  const r = await page.evaluate<number[]>(`${running("length")}.map((a) => a.playbackRate)`);
  expect(r).toEqual([0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);
  await page.locator("[data-tempo-ms]").fill("1000");
  await expect(page.locator("[data-tempo-now]")).toHaveText("1000ms");
  await page.locator('[data-bench="way"]').getByRole("button", { name: "動かす" }).click();
  const d = await page.evaluate<number[]>(
    `${running("way")}.map((a) => a.effect.getTiming().duration)`,
  );
  expect(new Set(d)).toEqual(new Set([1000]));
});

test("動きを減らす設定では自動で動かず、押したときだけ動く", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("tempo/");
  await page.waitForTimeout(400);
  expect(await page.evaluate(`${running("length")}.length`)).toBe(0);
  await page.locator('[data-bench="length"]').getByRole("button", { name: "動かす" }).click();
  expect(await page.evaluate(`${running("length")}.length`)).toBe(6);
});
