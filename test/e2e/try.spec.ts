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
  await expect(button).toHaveAttribute("data-id", "bt56");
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

test("2つを並べて比べ、良いほうに決める。URL でも渡せる", async ({ page, isMobile }) => {
  test.skip(isMobile, "スマホでは並べず、同じ場所で入れ替える");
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

test("カーソルを載せただけでは替わらず、押すと替わる", async ({ page, isMobile }) => {
  test.skip(isMobile, "カーソルの無い端末");
  await ready(page);
  const button = on(page, "a", "button");
  const card = page.locator('[data-t-use="bt57"]');
  await card.hover();
  await page.waitForTimeout(500);
  await expect(button).toHaveAttribute("data-id", "bt30");
  await card.click();
  await expect(button).toHaveAttribute("data-id", "bt57");
});

test("画面・紙・動きの場面にも、全部の見本が入る", async ({ page }) => {
  await ready(page);
  for (const [scene, n] of [
    ["画面", 10],
    ["紙", 9],
    ["動き", 7],
  ] as const) {
    await page
      .getByRole("group", { name: "見せる場面" })
      .getByRole("button", { name: scene })
      .click();
    const items = page.locator('[data-t-pane="a"] [data-part] > dc-item[data-id]');
    await expect(items).toHaveCount(n);
    const empty = await items.evaluateAll(
      (list) => list.filter((x) => !(x as HTMLElement).offsetHeight).length,
    );
    expect(empty).toBe(0);
  }
  // 画面切替は、押すと次の画面になる
  await page.locator("[data-t-part]").selectOption("transition");
  const item = on(page, "a", "transition");
  await item.click();
  await expect(item).toHaveAttribute("data-demo", /.*/);
});

test("スマホ：画面を送らずに、選ぶ・くらべる・決める・たたむができる", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "スマホの形だけ");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 600 });
    await ready(page);
    // 道具は全部、最初から画面の中にあって、指で押せる大きさ
    const small = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          ".back, .scenes button, .seg.wide button, [data-t-undo], .now button, .now select, .dock button",
        ),
      ]
        .filter((el) => el.offsetHeight)
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(
          ({ r }) =>
            r.height < 44 ||
            r.width < 36 ||
            r.top < 0 ||
            r.bottom > innerHeight + 1 ||
            r.right > innerWidth + 1,
        )
        .map(({ el, r }) => `${el.textContent} ${r.width}x${r.height} ${r.right}`),
    );
    // 場面の名前も、送らずに全部読める
    expect(
      await page.locator(".scenes").evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);
    expect(small).toEqual([]);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe(
      "hidden",
    );
  }
  const seen = () =>
    page
      .locator('[data-t-pane="a"], [data-t-pane="b"]')
      .evaluateAll((list) =>
        list
          .filter((x) => (x as HTMLElement).offsetHeight)
          .map((x) => x.querySelector('[data-part="button"] > dc-item')?.getAttribute("data-id")),
      );
  await page.getByRole("button", { name: "くらべる" }).tap();
  await page.locator('[data-t-use="bt57"]').tap();
  await expect.poll(seen).toEqual(["bt57"]);
  await page.getByRole("button", { name: "A", exact: true }).tap();
  await expect.poll(seen).toEqual(["bt30"]);
  await page.getByRole("button", { name: "くらべる" }).tap();
  await expect.poll(seen).toEqual(["bt57"]);
  await page.getByRole("button", { name: "これに決める" }).tap();
  await expect(page.getByRole("button", { name: "これに決める" })).toBeHidden();
  await expect.poll(seen).toEqual(["bt57"]);
  // 同じ所をもう一度押すとたたみ、ページが広がる
  const tall = () => page.locator("[data-t-stage]").evaluate((el) => el.clientHeight);
  const was = await tall();
  await page.getByRole("tab", { name: "部品" }).tap();
  await expect.poll(tall).toBeGreaterThan(was + 100);
  await page.getByRole("tab", { name: "書体" }).tap();
  await expect(page.locator('[data-t-use="fn07"]')).toBeVisible();
});

test("通信が途切れても、取り直して開く", async ({ page }) => {
  let cut = 0;
  await page.route("**/try/first/home.json", (route) =>
    cut++ ? route.continue() : route.abort("connectionreset"),
  );
  await ready(page);
  expect(cut).toBe(2);
  await expect(on(page, "a", "button")).toHaveAttribute("data-id", "bt30");
});

test("角丸などの値は、ページの要素に当たる", async ({ page }) => {
  await ready(page);
  await page.locator("[data-t-part]").selectOption("radius");
  const cell = page.locator('[data-t-pane="a"] .cell').first();
  const round = () => cell.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  await page.locator('[data-t-use="r01"]').click();
  await expect.poll(round).toBe("0px");
  await page.locator('[data-t-use="r07"]').click();
  await expect.poll(round).not.toBe("0px");
});

test("大きく見たまま、名前で探して書体を替え、お客さまの言葉で見せる", async ({
  page,
  isMobile,
}) => {
  await ready(page);
  if (isMobile) await page.getByRole("button", { name: "さがす" }).click();
  else {
    await page.getByRole("button", { name: "大きく見る" }).click();
    await page.getByRole("button", { name: "見本を選ぶ" }).click();
  }
  await page.locator("[data-t-find]").fill("shippori");
  await page.locator('[data-t-hit="font"]').first().click();
  const face = () =>
    page.locator('[data-t-pane="a"] .page').evaluate((el) => getComputedStyle(el).fontFamily);
  await expect.poll(face).toContain("Shippori Mincho");
  await page.getByRole("tab", { name: "言葉" }).click();
  await page.locator('[data-t-word="name"]').fill("喫茶みなと");
  await page.locator('[data-t-word="head"]').fill("朝ごはんの店");
  await expect(on(page, "a", "header")).toContainText("喫茶みなと");
  await expect(on(page, "a", "hero")).toContainText("朝ごはんの店");
  // 言葉は URL に入らない
  await page.getByRole("tab", { name: "渡す" }).click();
  await page.getByRole("button", { name: "この組のURLをコピー" }).click();
  const link = decodeURIComponent(await page.locator("[data-t-link]").inputValue());
  expect(link).toContain("fn07");
  expect(link).not.toMatch(/喫茶|朝ごはん/);
});

test("分類の名前で探すと、その分類が開く", async ({ page, isMobile }) => {
  await ready(page);
  if (isMobile) await page.getByRole("button", { name: "さがす" }).click();
  await page.locator("[data-t-find]").fill("名刺");
  await page.locator('[data-t-kind="name-card"]').click();
  await expect(page.locator("[data-t-part]")).toHaveValue("name-card");
  await expect(on(page, "a", "name-card")).toBeInViewport();
});

test("読み上げと画面幅の検査", async ({ page, isMobile }) => {
  await ready(page);
  if (isMobile) await page.getByRole("button", { name: "くらべる" }).click();
  await page.locator(isMobile ? '[data-t-use="bt57"]' : '[data-t-vs="bt57"]').click();
  await expect(on(page, "b", "button")).toHaveAttribute("data-id", "bt57");
  const over = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await over()).toBeLessThanOrEqual(0);
  for (const tab of ["部品", "書体", "色", "言葉", "渡す"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    const r = await new AxeBuilder({ page })
      .include("[data-try]")
      .exclude("[data-t-scroll] > .page")
      .analyze();
    expect(r.violations.map((v) => `${tab} ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await over()).toBeLessThanOrEqual(0);
  }
});
