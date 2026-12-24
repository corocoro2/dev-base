import { expect, test } from "@playwright/test";

// 紙に出したときの枚数。中身の無い紙が続かないこと（印刷の見切れは print.spec.ts）
const sheets = (pdf: Buffer) =>
  (pdf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;

test("書き出しの定義書は、中身のある枚数だけ出る @desktop", async ({ page }) => {
  await page.goto("export/");
  await expect(page.locator(".doc h2").first()).toBeVisible();
  expect(sheets(await page.pdf({ preferCSSPageSize: true }))).toBeLessThanOrEqual(3);
});

test("プレビューの紙面は1枚で出る。Web のページは操作の部品が紙に出ない @desktop", async ({
  page,
}) => {
  await page.goto("preview/");
  await page.locator(".pv-web").waitFor();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".panel").first()).toBeHidden();
  await expect(page.locator(".pv-web")).toBeVisible();
  await page.emulateMedia({ media: null });
  await page.locator("[data-pv-media=print]").click();
  await page.locator(".pv-sheet").waitFor();
  expect(sheets(await page.pdf({ preferCSSPageSize: true, printBackground: true }))).toBe(1);
});
