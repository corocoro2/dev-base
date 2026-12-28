import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

// 見本は増えていくので、数はデータから数える
const colorCount = readdirSync("catalog/categories/color/items").filter(
  (n) => n !== ".gitkeep",
).length;

test.describe("分類ページ", () => {
  test("トップ → 大分類 → 分類 とたどれる", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("link", { name: /動き/ }).last().click();
    await expect(page.getByRole("heading", { level: 1, name: "動き" })).toBeVisible();
    await page
      .getByRole("link", { name: /ローディング/ })
      .last()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "ローディング" })).toBeVisible();
  });

  test("左の木が今の分類を示す @desktop", async ({ page }) => {
    await page.goto("shape/radius/");
    await expect(page.locator('.tree [aria-current="page"]')).toHaveText("角丸");
  });

  test("見本の数と値が出る", async ({ page }) => {
    await page.goto("color/color/");
    await expect(page.locator(".card")).toHaveCount(colorCount);
    await expect(page.locator("#c01")).toContainText("#8c6f5a");
    await expect(page.locator("#c01")).toContainText("01-01-01");
  });

  test("媒体を「紙」にすると Web だけの見本が隠れ、次に開いても続く", async ({ page }) => {
    await page.goto("motion/loading/");
    await expect(page.locator(".card").first()).toBeVisible();
    await page.getByRole("button", { name: "紙" }).click();
    await expect(page.locator(".card").first()).toBeHidden();
    await expect(page.locator('.media-note[data-when="print"]')).toBeVisible();
    await page.goto("shape/radius/");
    // 角丸は Web と紙の両方なので見える
    await expect(page.locator(".card").first()).toBeVisible();
    await page.goto("motion/loading/");
    await expect(page.locator(".card").first()).toBeHidden();
  });

  test("スマホでは分類を開閉式の一覧から選べ、今いる場所が見出しに出る @mobile", async ({
    page,
  }) => {
    await page.goto("motion/loading/");
    const menu = page.locator(".mnav");
    await expect(menu.locator("summary")).toContainText("07 動き › ローディング");
    await expect(menu.getByRole("link", { name: "角丸" })).toBeHidden();
    await menu.locator("summary").click();
    await menu.getByRole("link", { name: "角丸" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "角丸" })).toBeVisible();
    await expect(page.locator(".mnav summary")).toContainText("03 形 › 角丸");
  });

  test("スマホでは、ページの途中からでも下の帯で分類を開いて移れる @mobile", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "スマホの帯だけ");
    await page.goto("parts/button/");
    await page.evaluate(() => scrollTo(0, 3000));
    const foot = page.getByRole("navigation", { name: "主な行き先" });
    await expect(foot).toBeInViewport({ ratio: 1 });
    const at = await page.evaluate(() => scrollY);
    const cats = foot.getByRole("button", { name: "分類" });
    await cats.tap();
    await expect(page.locator(".mnav nav")).toBeInViewport();
    await cats.tap();
    await expect(page.locator(".mnav nav")).toBeHidden();
    expect(Math.abs((await page.evaluate(() => scrollY)) - at)).toBeLessThan(4);
    await cats.tap();
    await page.locator(".mnav").getByRole("link", { name: "角丸" }).tap();
    await expect(page.getByRole("heading", { level: 1, name: "角丸" })).toBeVisible();
    await foot.getByRole("link", { name: "さがす" }).tap();
    await expect(page).toHaveURL(/search/);
    await expect(foot.getByRole("link", { name: "さがす" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("すべて停止は名前を変えずに押下状態だけ切り替わる", async ({ page }) => {
    await page.goto("motion/loading/");
    const stop = page.getByRole("button", { name: "すべて停止" });
    await stop.click();
    await expect(stop).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "すべて停止" })).toBeVisible();
  });
});

test.describe("見本の詳細", () => {
  test("一覧の番号から詳細へ行き、コードを持ち帰れる", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "クリップボードの許可は chromium で確認");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("motion/hover/");
    await page.getByRole("link", { name: "07-03-05" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("左から塗る");
    await page.getByRole("button", { name: "コピー" }).last().click();
    await expect(page.locator("#announce")).toHaveText("コピーしました");
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain("button");
    // 実演用の指定は持ち帰らない
    expect(text).not.toContain("data-demo");
  });

  test("前後の見本へ移れる", async ({ page }) => {
    await page.goto("color/color/c01/");
    await page.locator("[data-pager]").getByRole("link", { name: /小麦/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("小麦");
  });
});

test.describe("お気に入り・最近見た", () => {
  test("星を押すと数が増え、お気に入りの一覧に出て、外せる", async ({ page }) => {
    await page.goto("color/color/");
    const star = page.getByRole("button", { name: "お気に入り 01-01-03" });
    await star.click();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-fav-count]").first()).toHaveText("1");
    await page.goto("favorites/");
    await expect(page.locator('[data-list="fav"] li')).toHaveCount(1);
    await expect(page.locator('[data-list="fav"] li')).toContainText("若竹01-01-03");
    await page.getByRole("button", { name: "01-01-03 若竹 をお気に入りから外す" }).click();
    await expect(page.locator('[data-list="fav"] li')).toHaveCount(0);
    await expect(page.getByText("まだありません。")).toBeVisible();
  });

  test("詳細を開くとトップの「最近見た見本」に並ぶ", async ({ page }) => {
    await page.goto("./");
    await expect(page.locator(".recent")).toBeHidden();
    await page.goto("motion/loading/ld03/");
    await page.goto("color/color/c02/");
    await page.goto("./");
    await expect(page.locator('[data-list="recent"] li')).toHaveCount(2);
    await expect(page.locator('[data-list="recent"] li').first()).toContainText("01-01-02");
  });
});

test.describe("並べ替え・絞り込み・番号で移動", () => {
  test("動きを長さで並べ替え、きっかけで絞り込める。状態は URL に残る", async ({ page }) => {
    await page.goto("motion/attention/");
    await page.getByLabel("並べ替え").selectOption("dur");
    const durs = await page
      .locator("ol.grid > li:not([hidden])")
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-s-dur"))));
    expect(durs).toEqual([...durs].sort((a, b) => a - b));
    await page.getByLabel("きっかけ").selectOption("ループ");
    for (const t of await page
      .locator("ol.grid > li:not([hidden])")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-f-trigger"))))
      expect(t).toBe("ループ");
    expect(page.url()).toContain("sort=dur");
    await page.reload();
    await expect(page.getByLabel("きっかけ")).toHaveValue("ループ");
  });

  test("色を明るさで並べ替える", async ({ page }) => {
    await page.goto("color/color/?sort=l");
    const ls = await page
      .locator("ol.grid > li")
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-s-l"))));
    expect(ls).toEqual([...ls].sort((a, b) => a - b));
  });

  test("/ キーで番号を入れて移動できる。無い番号はその場で知らせる @desktop", async ({ page }) => {
    await page.goto("./");
    await page.keyboard.press("/");
    const input = page.getByRole("textbox", { name: "番号か言葉" });
    await expect(input).toBeFocused();
    await input.fill("07-99-01");
    await input.press("Enter");
    await expect(page.getByRole("alert")).toHaveText("07-99-01 はありません。");
    await input.fill("070305");
    await input.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("左から塗る");
    await expect(page.locator(".bno")).toHaveText("07-03-05");
  });

  test("番号の固定リンクは見本・分類へ転送する", async ({ page }) => {
    await page.goto("n/01-01-02/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("小麦");
    await expect(page.locator(".bno")).toHaveText("01-01-02");
    await page.goto("n/07-01/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ローディング");
  });

  test("大分類を移った分類は、古い URL と古い番号からも開ける", async ({ page }) => {
    await page.goto("page/hero/hr01/?x=1#k=v");
    // 見本そのものにも見出しがあるので、ページの見出しは名前で探す
    await expect(page.getByRole("heading", { level: 1, name: "左文字右絵" })).toBeVisible();
    await expect(page.locator(".bno")).toHaveText("11-01-01");
    await expect(page).toHaveURL(/\/section\/hero\/hr01\/\?x=1#k=v$/);
    await page.goto("page/gallery/");
    await expect(page).toHaveURL(/\/section\/gallery\/$/);
    await page.goto("n/09-09-01/");
    await expect(page).toHaveURL(/\/section\/hero\/hr01\/$/);
    await page.goto("n/09-15/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("写真の並べ方");
  });

  test("番号の入力でも、移る前の古い番号を受け付ける @desktop", async ({ page }) => {
    await page.goto("./");
    await page.keyboard.press("/");
    const input = page.getByRole("textbox", { name: "番号か言葉" });
    await input.fill("09-15");
    await input.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("写真の並べ方");
  });
});

test.describe("書体の見本", () => {
  test("自由入力が全部の見本に反映され、書体は自サイトから読む", async ({ page, baseURL }) => {
    const fonts: string[] = [];
    page.on("request", (r) => r.url().includes("/fonts/") && fonts.push(r.url()));
    await page.goto("type/font/");
    await page.getByLabel("見本の文").fill("書体を比べる");
    const texts = page.locator("[data-specimen]");
    await expect(texts.first()).toHaveText("書体を比べる");
    await expect(texts.nth(3)).toHaveText("書体を比べる");
    expect(fonts.length).toBeGreaterThan(0);
    for (const u of fonts) expect(u.startsWith(new URL(baseURL ?? "").origin)).toBe(true);
  });
  test("詳細で太さを切り替えられる", async ({ page }) => {
    await page.goto("type/font/fn01/");
    await page.getByRole("button", { name: "700" }).click();
    await expect(page.getByRole("button", { name: "700" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".show [data-specimen-root]")).toHaveCSS("font-weight", "700");
  });
});

test.describe("索引・新着・フォントの出典", () => {
  test("索引から分類へ移動できる", async ({ page }) => {
    await page.goto("all/");
    await page
      .locator(".list")
      .getByRole("link", { name: /^\d+-\d+\s*角丸/ })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "角丸" })).toBeVisible();
    // ほかの呼び名からも引ける
    await page.goto("all/");
    await page.locator(".see", { hasText: "アコーディオン" }).getByRole("link").click();
    await expect(page).toHaveURL(/\/parts\/accordion\/$/);
  });
  test("新着に見本が並び、フォントの出典に全書体が載る", async ({ page }) => {
    await page.goto("new/");
    await expect(page.locator(".card").first()).toBeVisible();
    // 1日に大量に足しても、1つの分類だけで埋まらない
    const cats = await page
      .locator(".card a[href*='/']")
      .evaluateAll((as) => new Set(as.map((a) => a.getAttribute("href")?.split("/")[3])).size);
    expect(cats).toBeGreaterThan(5);
    await page.goto("fonts/");
    await expect(page.locator("tbody tr")).toHaveCount(
      readdirSync("catalog/categories/font/items").filter((d) => d.startsWith("fn")).length,
    );
  });
});

test.describe("プレビュー", () => {
  test("お気に入りが枠に入り、‹ › で差し替えられ、紙のタブで紙面の道具が出る", async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("fav:v1", JSON.stringify(["c01", "c05", "bt01", "bt04", "fn01"])),
    );
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("preview/");
    const button = page.locator(".pv-row", { hasText: "ボタン" });
    await expect(button).toContainText("1 / 2");
    await button.getByRole("button", { name: "ボタンを次の候補に" }).click();
    await expect(button).toContainText("2 / 2");
    // お気に入りが無い枠は既定の見本で、選びに行けるリンクが出る
    await expect(page.locator(".pv-row", { hasText: "カード" })).toContainText("既定");
    // 見本は影の中に組み込まれる
    await expect(page.locator("[data-pv-stage] dc-item").first()).toBeAttached();
    await page.locator("[data-pv-media=print]").click();
    await expect(page.getByRole("button", { name: "実寸で印刷" })).toBeVisible();
    await expect(page.locator(".pv-sheet")).toBeVisible();
    expect(errors).toEqual([]);
  });
  test("区画を足す・外す・並べ替えができ、開き直しても書き出しでも同じ並びになる", async ({
    page,
  }) => {
    await page.goto("preview/");
    const parts = () =>
      page
        .locator("[data-pv-part]")
        .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.pvPart));
    await page.getByRole("button", { name: "＋ チーム紹介" }).click();
    await page.getByRole("button", { name: "＋ ヒーロー" }).click();
    await page.getByRole("button", { name: "題と導入文を外す" }).click();
    await page.getByRole("button", { name: "チーム紹介を上へ" }).click();
    const want = ["header", "hero", "cards", "feature", "stats", "team", "testimonial", "cta"];
    expect(await parts()).toEqual([...want, "footer"]);
    // お気に入りが無くても、分類の見本を順に見られる
    const team = page.locator("[data-pv-row=team]");
    await expect(team).toContainText("既定");
    await team.getByRole("button", { name: "チーム紹介を次の候補に" }).click();
    await expect(team).toContainText("11-08-02");
    await page.reload();
    expect(await parts()).toEqual([...want, "footer"]);
    await expect(team).toContainText("11-08-02");
    await page.goto("export/");
    await expect(page.locator("main")).toContainText("11-08-02");
    await page.goto("preview/");
    await page.getByRole("button", { name: "はじめに戻す" }).click();
    await expect(page.locator("[data-pv-part=lead]")).toBeAttached();
    await expect(page.locator("[data-pv-part=team]")).toHaveCount(0);
  });
  test("4色の組の見本から、その色でプレビューを開き、元の組み立てに戻せる", async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("preview:v1"))
        localStorage.setItem(
          "preview:v1",
          JSON.stringify({ media: "web", picks: { "web-top:button": "bt04" }, overlays: {} }),
        );
    });
    await page.goto("color/scheme/pal02/");
    await page.getByRole("link", { name: "この4色でプレビューする" }).click();
    const main = () =>
      page.locator("[data-pv-stage]").evaluate((e) => e.style.getPropertyValue("--dc-main"));
    await expect.poll(main).toBe("#1f4fd8");
    // 前の組み立て（ボタン）は残したまま、色だけ替わる
    await expect(page.locator(".pv-row", { hasText: "ボタン" })).toContainText("04-01-04");
    await page.getByRole("button", { name: "4色の組を次の候補に" }).click();
    await expect.poll(main).not.toBe("#1f4fd8");
    await page.getByRole("button", { name: "開く前の組み立てに戻す" }).click();
    await expect.poll(main).toBe("#1f3a5f");
  });
  test("PC とスマホの本来の幅で組む", async ({ page }) => {
    await page.goto("preview/");
    const width = () => page.locator(".pv-web").evaluate((e) => getComputedStyle(e).width);
    await page.locator("[data-pv-view=pc]").click();
    expect(await width()).toBe("1024px");
    await page.locator("[data-pv-view=sp]").click();
    expect(await width()).toBe("375px");
  });
});

test.describe("受け渡し用の URL", () => {
  test("コピーした URL を別の端末で開くと、お気に入りと割り当てを読み込める", async ({
    page,
    browser,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("fav:v1", JSON.stringify(["c01", "bt04"]));
      localStorage.setItem(
        "preview:v1",
        JSON.stringify({ media: "web", picks: { "web-top:button": "bt04" }, overlays: {} }),
      );
    });
    await page.goto("favorites/");
    await page.getByRole("button", { name: "共有用のURLをコピー" }).click();
    const shared = await page.getByLabel("共有用のURL").inputValue();
    expect(shared).toContain("/book/#v=1&f=c01.bt04&p=web-top~button~bt04");
    // 見本の番号だけで、名前などの自由な文字は入らない
    expect(new URL(shared).hash).toMatch(/^#[a-z0-9=&.~_-]+$/);

    // 別の端末（空のブラウザ）で開く
    const other = await browser.newContext({ baseURL: page.url() });
    const p2 = await other.newPage();
    await p2.goto(shared);
    // 受け取った人には、まず見本帳で実物が並ぶ
    await expect(p2.locator(".card:visible")).toHaveCount(2);
    await p2.getByRole("link", { name: "お気に入りに取り込む" }).click();
    const box = p2.getByRole("region", { name: "共有されたお気に入り" });
    await expect(box).toContainText("見本 2件");
    await expect(box).toContainText("割り当て 1枠");
    await box.getByRole("button", { name: "この内容に置き換える" }).click();
    await expect(box).toBeHidden();
    await expect(p2.locator("[data-list=fav] li")).toHaveCount(2);
    expect(new URL(p2.url()).hash).toBe("");
    const picks = await p2.evaluate(
      () => JSON.parse(localStorage.getItem("preview:v1") ?? "{}").picks,
    );
    expect(picks).toEqual({ "web-top:button": "bt04" });
    await other.close();
  });

  test("知らない見本や版の違う URL は読み込まない", async ({ page }) => {
    await page.goto("favorites/#v=1&f=zz999.c01");
    await expect(page.getByRole("region", { name: "共有されたお気に入り" })).toContainText(
      "このカタログに無い 1件",
    );
    await page.goto("favorites/#v=9&f=c01");
    await page.reload();
    await expect(page.locator("[data-share-import]")).toBeHidden();
  });
});

test.describe("書き出し", () => {
  test("お気に入りから定義書と tokens.css を作り、保存できる。紙では CSV と紙の仕様が出る", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem("fav:v1", JSON.stringify(["c01", "c05", "fn01", "r03", "bt04"])),
    );
    await page.goto("export/");
    const doc = page.locator("[data-ex-doc]");
    await expect(doc.getByRole("heading", { name: "デザイン定義書" })).toBeVisible();
    await expect(doc).toContainText("SIL Open Font License 1.1");
    await expect(page.locator("[data-ex-code=css]")).toContainText(
      "--dc-surface: var(--color-bg);",
    );
    await expect(page.locator("[data-ex-code=css]")).toContainText("--radius-1:");
    await expect(page.locator("[data-ex-file=csv]")).toBeHidden();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("[data-ex-file=css]").getByRole("button", { name: "保存" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("tokens.css");

    await page.locator("[data-ex-media=print]").click();
    await expect(doc).toContainText("紙の仕様");
    await expect(doc).toContainText("入稿用ではありません");
    await expect(page.locator("[data-ex-file=csv]")).toBeVisible();
    await expect(page.locator("[data-ex-code=csv]")).toContainText("紙,仕上がり,210×297mm");
    const json = JSON.parse((await page.locator("[data-ex-code=json]").textContent()) ?? "{}");
    expect(json.print.paper.bleed.$value).toBe(3);
  });
});

test("書き出した tokens.css を空の HTML に読み込むと、見本の色がプレビューと同じになる", async ({
  page,
  browser,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("fav:v1", JSON.stringify(["c01", "c03", "c05", "c08"])),
  );
  const VARS = ["surface", "ink", "main", "on-main", "sub", "soft", "line", "mute"];
  // 変数をそのまま背景にした小さな箱の色を、canvas に塗って sRGB の値で比べる（書き方の違いを消す）
  const probe = (vars: string[]) => {
    const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
    const out: Record<string, number[]> = {};
    for (const v of vars) {
      const d = document.createElement("div");
      d.style.background = `var(--dc-${v})`;
      (document.querySelector("[data-pv-stage]") ?? document.body).append(d);
      ctx.fillStyle = getComputedStyle(d).backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      out[v] = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      d.remove();
    }
    return out;
  };
  await page.goto("preview/");
  const inPreview = await page.evaluate(probe, VARS);
  await page.goto("export/");
  const css = (await page.locator("[data-ex-code=css]").textContent()) ?? "";
  const blank = await browser.newPage();
  await blank.setContent(`<!doctype html><style>${css}</style><body></body>`);
  const inBlank = await blank.evaluate(probe, VARS);
  await blank.close();
  for (const v of VARS)
    for (const [i, c] of (inPreview[v] ?? []).entries())
      expect(Math.abs(c - (inBlank[v]?.[i] ?? -99)), `--dc-${v}`).toBeLessThanOrEqual(2);
});

test.describe("見せる分類を絞る URL", () => {
  test("選んだ分類だけが木と一覧に出て、案内から元に戻せる", async ({ page, browser }) => {
    await page.goto("favorites/");
    await page.getByText("依頼主に送る URL を作る").click();
    await page.getByRole("group", { name: "部品" }).getByLabel("ボタン").check();
    await page.getByRole("group", { name: "色" }).getByLabel("カラー").check();
    await page.getByRole("button", { name: "この分類の URL をコピー" }).click();
    const sent = await page.getByLabel("依頼主に送る URL").inputValue();
    expect(new URL(sent).hash).toBe("#v=1&k=color.button");

    const other = await browser.newContext({ baseURL: page.url() });
    const p2 = await other.newPage();
    await p2.goto(sent);
    const box = p2.getByRole("complementary", { name: /依頼で見る分類だけ/ });
    await expect(box).toContainText("（2分類）");
    await expect(box.getByRole("link")).toHaveText(["カラー", "ボタン"]);
    // URL からは k を外し、お気に入りの受け取りは出さない
    expect(new URL(p2.url()).hash).toBe("");
    await expect(p2.locator(".groups > li:not([hidden])")).toHaveCount(2);
    // 別のページに移っても絞り込みは続く
    await box.getByRole("link", { name: "ボタン" }).click();
    await expect(p2.locator(".tree [data-cat]:not([hidden])")).toHaveCount(2);
    await p2.getByRole("button", { name: "すべての分類を表示する" }).click();
    await expect(box).toBeHidden();
    await expect(p2.locator(".tree [data-cat][hidden]")).toHaveCount(0);
    await other.close();
  });
});
