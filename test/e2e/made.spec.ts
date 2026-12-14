import { expect, test } from "@playwright/test";

test("このサイトの作り：実際のコードが載り、星は押して試せる", async ({ page }) => {
  await page.goto("made/");
  const parts = page.locator("section.part");
  await expect(parts).toHaveCount(6);
  for (const code of await page.locator("pre.code code").all())
    expect((await code.textContent())?.length ?? 0).toBeGreaterThan(40);
  await expect(page.locator("#code-fav")).toContainText("fav-pop");
  const star = page.locator("#try-fav [data-fav]");
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
});
