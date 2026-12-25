import { expect, test } from "@playwright/test";

test("タブの見本は、押すと中身も替わる", async ({ page }) => {
  await page.goto("nav/tabs/");
  const cards = page.locator("ol.grid dc-item");
  const n = await cards.count();
  for (let i = 0; i < n; i++) {
    const tabs = cards.nth(i).getByRole("tab");
    const count = await tabs.count();
    const seen = new Set<string>();
    for (let k = 0; k < count; k++) {
      await tabs.nth(k).click();
      const panel = cards.nth(i).locator('[role="tabpanel"]:visible');
      await expect(panel).toHaveCount(1);
      seen.add(await panel.innerHTML());
    }
    expect(seen.size, `${i + 1}件目`).toBe(count);
  }
});

test("窓の見本は、ボタン・幕・Esc で閉じ、もう一度開ける", async ({ page }) => {
  await page.goto("status/modal/mo01/");
  const it = page.locator(".show dc-item");
  const dlg = it.locator('[role="dialog"]');
  const open = it.getByRole("button", { name: "窓を開く" });
  const height = await it.evaluate((e) => e.clientHeight);
  await it.getByRole("button", { name: "保存する" }).click();
  await expect(dlg).toBeHidden();
  await expect(open).toBeFocused();
  expect(await it.evaluate((e) => e.clientHeight)).toBe(height);
  await open.click();
  await expect(dlg).toBeVisible();
  await expect(it.getByRole("button", { name: "保存しない" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dlg).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(dlg).toBeVisible();
  await it.locator(".sc").click({ position: { x: 4, y: 4 } });
  await expect(dlg).toBeHidden();
});

test("並び順の窓は、選んだ印が移ってから閉じる", async ({ page }) => {
  await page.goto("status/modal/mo11/");
  const it = page.locator(".show dc-item");
  await it.getByRole("button", { name: "安い順" }).click();
  await it.getByRole("button", { name: "窓を開く" }).click();
  await expect(it.locator('[aria-pressed="true"]')).toHaveText(/^安い順.*✓$/);
});

test("ツールチップは、見本のページでは印に重ねた時だけ出る @desktop", async ({ page }) => {
  await page.goto("status/tooltip/tt01/");
  const it = page.locator(".show dc-item");
  const tip = it.getByRole("tooltip");
  await expect(tip).toHaveCSS("opacity", "1");
  await it.hover({ position: { x: 6, y: 6 } });
  await expect(tip).toHaveCSS("opacity", "0");
  await it.locator("[aria-describedby]").hover();
  await expect(tip).toHaveCSS("opacity", "1");
});

test("持ち帰った窓のコードは、ボタンで開き、Esc で閉じて元へ戻る @desktop", async ({
  page,
  context,
}) => {
  await page.goto("status/modal/mo01/");
  const [html, css, js] = await Promise.all(
    ["html", "css", "js"].map((k) => page.locator(`#${k}-mo01`).textContent()),
  );
  const own = await context.newPage();
  await own.setContent(
    `<style>${css}</style><button data-open="mo01">開く</button>${html}<script>${js}</script>`,
  );
  const dlg = own.getByRole("dialog");
  await expect(dlg).toBeHidden();
  await own.getByRole("button", { name: "開く" }).click();
  await expect(dlg).toBeVisible();
  await expect(own.getByRole("button", { name: "保存しない" })).toBeFocused();
  await own.keyboard.press("Shift+Tab");
  await expect(own.getByRole("button", { name: "保存する" })).toBeFocused();
  await own.keyboard.press("Escape");
  await expect(dlg).toBeHidden();
  await expect(own.getByRole("button", { name: "開く" })).toBeFocused();
});
