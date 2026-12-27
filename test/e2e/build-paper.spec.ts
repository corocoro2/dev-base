import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const start = async (page: Page, id: string, kind?: string) => {
  await page.goto("build/paper/");
  if (kind) await page.locator(`.start [data-p-kind="${kind}"]`).click();
  await page.locator(`[data-p-start="${id}"]`).click();
  await expect(page.locator(".p-sheet dc-item h1, .p-sheet dc-item h3").first()).toBeVisible();
};
const front = (page: Page) => page.locator(".p-sheet").first().locator("dc-item");

test("チラシを選び、形・色を替え、題と写真を入れて、1つ戻せる", async ({ page }) => {
  await start(page, "fl21");
  await page.getByRole("tab", { name: "言葉と写真" }).click();
  await page.getByLabel("題（改行できます）").fill("朝どれ、\nあります。");
  await expect(front(page).locator("h3")).toContainText("あります。");
  await page.locator("[data-p-photo]").setInputFiles({
    name: "a.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await expect(front(page).locator("img")).toHaveCount(1);
  // 形を替えても、題は引き継ぐ
  await page.getByRole("tab", { name: "形" }).click();
  await page.locator('#p-panel-shape [data-p-use][aria-pressed="false"]').first().click();
  await expect(front(page)).toContainText("あります。");
  await page.getByRole("button", { name: "1つ戻す" }).click();
  await expect(front(page).locator("img")).toHaveCount(1);
  await page.getByRole("tab", { name: "色" }).click();
  await page.locator("[data-p-scheme]").nth(3).click();
  await expect(page.locator("[data-p-scheme]").nth(3)).toHaveAttribute("aria-pressed", "true");
  const box = await new AxeBuilder({ page }).include("[data-build-paper]").analyze();
  expect(box.violations.map((v) => `${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
});

test("長い題を入れても、紙からはみ出さない", async ({ page }) => {
  await start(page, "fl26");
  await page.getByRole("tab", { name: "言葉と写真" }).click();
  await page.getByLabel("題（改行できます）").fill("となりの町まで聞こえる大きな秋の音楽まつり");
  await page.locator('[data-p-text="踊り"]').fill("みんなで輪になって踊る");
  const over = () =>
    page
      .locator(".p-sheet")
      .first()
      .evaluate((sheet) => {
        const box = sheet.getBoundingClientRect();
        const root = sheet.querySelector("dc-item")?.shadowRoot;
        return [...(root?.querySelectorAll("[data-mine]") ?? [])].map((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return Math.max(...[...r.getClientRects()].map((x) => x.right)) <= box.right;
        });
      });
  await expect.poll(over).toEqual([true, true]);
});

test("うら面に載せる・外す。紙の中に全部収まる", async ({ page }) => {
  await start(page, "mc02", "menu-card");
  await page.getByRole("tab", { name: "うら" }).click();
  for (const id of ["ib32", "ib31", "ib30", "ib29"]) {
    await page.locator(`[data-p-info="${id}"]`).click();
    await expect(page.locator(`.p-back dc-item[data-id="${id}"]`)).toHaveCount(1);
  }
  const inside = () =>
    page.locator(".p-sheet:has(.p-back)").evaluate((sheet) => {
      const s = sheet.getBoundingClientRect();
      return [...sheet.querySelectorAll("dc-item")].every((x) => {
        const r = x.getBoundingClientRect();
        return r.height > 10 && r.bottom <= s.bottom && r.right <= s.right && r.left >= s.left;
      });
    });
  await expect.poll(inside).toBe(true);
  await page.locator('[data-p-off="ib32"]').click();
  await expect(page.locator('.p-back dc-item[data-id="ib32"]')).toHaveCount(0);
  await page.getByLabel("うら面の題").fill("店のご案内");
  await expect(page.locator(".p-back h2")).toHaveText("店のご案内");
});

test("渡す URL に言葉は入らず、開くと同じ紙が出る @desktop", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await start(page, "nc27", "name-card");
  await page.getByRole("tab", { name: "言葉と写真" }).click();
  await page.getByLabel("名前（改行できます）").fill("見本 花子");
  await expect(front(page)).toContainText("見本 花子");
  await page.getByRole("tab", { name: "渡す" }).click();
  await page.getByRole("button", { name: "URLをコピー" }).click();
  const link = await page.locator("[data-p-link]").inputValue();
  expect(decodeURIComponent(link)).not.toContain("花子");
  const other = await context.browser()?.newPage();
  if (!other) throw new Error("ページを開けない");
  await other.goto(link);
  await expect(front(other).locator("h3")).toHaveText("原 みのり");
  await other.close();
});

test("印刷は、選んだ大きさの紙に、おもてとうらで2ページ @desktop", async ({ page }) => {
  await start(page, "fl26");
  await page.getByRole("tab", { name: "うら" }).click();
  await page.locator('[data-p-info="ib31"]').click();
  await expect(page.locator(".p-back dc-item")).toHaveCount(1);
  await page.getByRole("tab", { name: "大きさ" }).click();
  await page.locator('[data-p-size="a5"]').click();
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString(
    "latin1",
  );
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  const [, w, h] = /\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf) ?? [];
  expect(Math.abs(Number(w) - (148 * 72) / 25.4)).toBeLessThan(2);
  expect(Math.abs(Number(h) - (210 * 72) / 25.4)).toBeLessThan(2);
});

test("ヒアリングで選んだ大きさから始まる", async ({ page }) => {
  await page.goto("hearing/flyer/");
  await page.locator('[data-jump="size"]').click();
  await page.locator('[data-hq="size"] [data-hear-pick="ps03"]').click();
  await start(page, "fl26");
  await page.getByRole("tab", { name: "大きさ" }).click();
  await expect(page.locator('[data-p-size="a5"]')).toHaveAttribute("aria-pressed", "true");
});
