import { expect, test } from "@playwright/test";

test("用紙サイズの分類に、同じ縮尺の大きさ比べが出る", async ({ page }) => {
  await page.goto("print/paper-size/");
  const box = page.getByRole("region", { name: "大きさを比べる" });
  await expect(box.getByRole("img", { name: /A0 を半分ずつ切った図/ })).toBeVisible();
  await expect(box.getByRole("img", { name: /B0 を半分ずつ切った図/ })).toBeVisible();
  await expect(box.getByRole("img", { name: /よく使う大きさの重ね図/ })).toBeVisible();
  await expect(box.locator("tbody tr")).toHaveCount(8);
  // 同じ縮尺：A0 の図の幅は B0 の図の 1189/1456
  const [a, b] = await Promise.all(
    ["A0", "B0"].map((n) =>
      box
        .getByRole("img", { name: new RegExp(`${n} を半分ずつ`) })
        .evaluate((e) => e.getBoundingClientRect().width),
    ),
  );
  expect(Math.abs((a ?? 0) / (b ?? 1) - 1189 / 1456)).toBeLessThan(0.02);
});
