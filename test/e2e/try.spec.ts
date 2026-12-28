import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const ready = async (page: Page, to = "try/") => {
  await page.goto(to);
  await expect(page.locator("[data-try]:not([data-wait]):not([inert])")).toHaveCount(1);
};
const on = (page: Page, side: string, part: string) =>
  page.locator(`[data-t-pane="${side}"] [data-part="${part}"] > dc-item`).first();

test("全部の部品が入っていて、選ぶとその場で替わり、1つ戻せる", async ({ page }) => {
  await ready(page);
  const empty = await page
    .locator('[data-t-pane="a"] [data-part] > dc-item')
    .evaluateAll((list) => list.filter((x) => !(x as HTMLElement).offsetHeight).length);
  expect(empty).toBe(0);
  const button = on(page, "a", "button");
  await expect(button).toHaveAttribute("data-id", "bt30");
  await expect(button).toContainText("申し込む");
  await page.locator('[data-t-use="bt57"]').click();
  // ページの中のボタンが全部いっしょに替わる。言葉はそのまま
  for (const x of await page.locator('[data-t-pane="a"] [data-part="button"] > dc-item').all())
    await expect(x).toHaveAttribute("data-id", "bt57");
  await expect(button).toContainText("申し込む");
  await page.locator('[data-t-step="1"]').click();
  await expect(button).toHaveAttribute("data-id", "bt58");
  await page.getByRole("button", { name: "1つ戻す" }).click();
  await expect(button).toHaveAttribute("data-id", "bt57");
  // 別の部品
  await page.locator("[data-t-part]").selectOption("card");
  await page.locator('[data-t-use="cd15"]').click();
  await expect(on(page, "a", "card")).toHaveAttribute("data-id", "cd15");
  // 開き直しても残る
  await ready(page);
  await expect(button).toHaveAttribute("data-id", "bt57");
});

test("ページの部品を押すと、その部品の選ぶ欄になる", async ({ page }) => {
  await ready(page);
  await on(page, "a", "breadcrumb").click();
  await expect(page.locator("[data-t-part]")).toHaveValue("breadcrumb");
  await expect(page.locator('[data-t-use="bc16"]')).toHaveCount(1);
});

test("書体と色が、ページ全体に効く", async ({ page }) => {
  await ready(page);
  const box = page.locator('[data-t-pane="a"] .page');
  const look = () =>
    box.evaluate((el) => [getComputedStyle(el).fontFamily, getComputedStyle(el).backgroundColor]);
  const [face, bg] = await look();
  await page.getByRole("tab", { name: "書体" }).click();
  await page.locator('[data-t-use="fn07"]').click();
  await expect.poll(async () => (await look())[0]).not.toBe(face);
  await expect.poll(async () => (await look())[0]).toContain("Shippori Mincho");
  await page.getByRole("tab", { name: "色", exact: true }).click();
  await page.locator('[data-t-use="pal21"]').click();
  await expect.poll(async () => (await look())[1]).not.toBe(bg);
});

test("2つを並べて比べ、良いほうに決める。URL でも渡せる", async ({ page }) => {
  await ready(page);
  await page.locator('[data-t-vs="bt57"]').click();
  await expect(on(page, "a", "button")).toHaveAttribute("data-id", "bt30");
  await expect(on(page, "b", "button")).toHaveAttribute("data-id", "bt57");
  await expect(on(page, "a", "button")).toBeInViewport();
  await expect(on(page, "b", "button")).toBeInViewport();
  // 片方を送ると、もう片方も付いてくる
  const y = (s: string) =>
    page.locator(`[data-t-pane="${s}"] [data-t-scroll]`).evaluate((el) => el.scrollTop);
  const was = await y("b");
  await page.locator('[data-t-pane="a"] [data-t-scroll]').evaluate((el) => {
    el.scrollTop += 700;
  });
  await expect.poll(() => y("b")).toBeGreaterThan(was + 300);
  await page.getByRole("tab", { name: "渡す" }).click();
  await page.getByRole("button", { name: "この組のURLをコピー" }).click();
  const link = await page.locator("[data-t-link]").inputValue();
  await page.locator('[data-t-keep="b"]').click();
  await expect(page.locator('[data-t-pane="b"]')).toBeHidden();
  await expect(on(page, "a", "button")).toHaveAttribute("data-id", "bt57");
  await page.evaluate(() => localStorage.clear());
  await page.goto("404.html");
  await ready(page, link);
  await expect(on(page, "a", "button")).toHaveAttribute("data-id", "bt30");
  await expect(on(page, "b", "button")).toHaveAttribute("data-id", "bt57");
});

test("見本のページから、その見本を入れて開く", async ({ page }) => {
  await page.goto("parts/card/cd15/");
  await page.locator("[data-try-with]").click();
  await expect(on(page, "a", "card")).toHaveAttribute("data-id", "cd15");
  await expect(page.locator("[data-t-part]")).toHaveValue("card");
});

test("読み上げと画面幅の検査", async ({ page }) => {
  await ready(page);
  await page.locator('[data-t-vs="bt57"]').click();
  await expect(on(page, "b", "button")).toHaveAttribute("data-id", "bt57");
  const over = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await over()).toBeLessThanOrEqual(0);
  for (const tab of ["部品", "書体", "色", "渡す"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    const r = await new AxeBuilder({ page })
      .include("[data-try]")
      .exclude("[data-t-scroll] > .page")
      .analyze();
    expect(r.violations.map((v) => `${tab} ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await over()).toBeLessThanOrEqual(0);
  }
});
