import { describe, expect, it } from "vitest";
import { buildCatalog, catalog } from "../../src/lib/catalog";

const c = catalog();

describe("カタログ全体", () => {
  it("読み込めて、全分類がそろっている", () => {
    expect(c.groups.length).toBe(11);
    expect(c.categories.length).toBeGreaterThanOrEqual(57);
  });
});

describe("見本の重複", () => {
  // 空白と名前（クラス名・keyframes 名）の違いだけの見本は、同じものとみなす
  const norm = (s: string) =>
    s
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, "")
      .replace(/\.[a-z][\w-]*/gi, ".x")
      .replace(/class="[^"]*"/g, 'class=""')
      .replace(/@keyframes[\w-]+/g, "@keyframes")
      .replace(/animation(-name)?:[\w-]+/g, "animation:");
  it("同じ見た目・同じ値の見本が2つない", () => {
    const seen = new Map<string, string>();
    const dups: string[] = [];
    for (const it of c.items) {
      const key = `${it.category}|${norm(it.html)}|${norm(it.css)}|${JSON.stringify(it.params)}`;
      const prev = seen.get(key);
      if (prev) dups.push(`${prev} と ${it.id}`);
      else seen.set(key, it.id);
    }
    expect(dups).toEqual([]);
  });
});

// 分類を足すと、この describe.each が自動で増える（契約テスト）
describe.each(c.categories.map((x) => [x.id, x] as const))("分類 %s", (_, cat) => {
  it("定義文と描画方式がある", () => {
    expect(cat.definition.length).toBeGreaterThan(0);
    expect(cat.renderMode).toBeTruthy();
  });
  const items = c.items.filter((i) => i.category === cat.id);
  it.skipIf(items.length === 0).each(items.map((i) => [i.no, i] as const))(
    "#%i は分類の約束を守る",
    (_, item) => {
      if (cat.renderMode === "motion") {
        // 動きは keyframes か transition で書く
        expect(item.css).toMatch(/@keyframes|transition/);
        expect(item.html.length).toBeGreaterThan(0);
      }
    },
  );
});

describe("壊れたデータは止まる", () => {
  const base = {
    groups: { groups: [{ id: "color", no: 1, name: "色" }] },
    vocab: { trigger: ["ループ"] },
    categories: {
      "x/categories/loading/category.json": {
        id: "loading",
        group: "color",
        no: 1,
        name: "ローディング",
        reading: "ろーでぃんぐ",
        definition: "待ち時間",
        media: ["web"],
        renderMode: "motion",
        targetCount: 1,
      },
    },
    items: {},
    styles: {},
    markups: {},
  };
  const item = { id: "a", no: 1, name: "見本", createdBy: "human", addedAt: "2026-12-11" };
  it("正しい最小構成は通る", () => {
    expect(() => buildCatalog(base)).not.toThrow();
  });
  it.each([
    ["フォルダ名と ID が違う", { "x/categories/loading/items/b/item.json": item }],
    [
      "番号の重複",
      {
        "x/categories/loading/items/a/item.json": { ...item, posterAt: 0, trigger: "ループ" },
        "x/categories/loading/items/b/item.json": {
          ...item,
          id: "b",
          posterAt: 0,
          trigger: "ループ",
        },
      },
    ],
    ["動きなのに posterAt が無い", { "x/categories/loading/items/a/item.json": item }],
    [
      "決められた語にない trigger",
      { "x/categories/loading/items/a/item.json": { ...item, posterAt: 0, trigger: "ふわっと" } },
    ],
    [
      "分類の範囲外の媒体",
      {
        "x/categories/loading/items/a/item.json": {
          ...item,
          posterAt: 0,
          trigger: "ループ",
          media: ["print"],
        },
      },
    ],
  ])("%s", (_, items) => {
    expect(() => buildCatalog({ ...base, items })).toThrow();
  });
  it("同じ大分類で分類の番号が重複すると止まる", () => {
    const loading = base.categories["x/categories/loading/category.json"];
    const categories = {
      ...base.categories,
      "x/categories/spinner/category.json": { ...loading, id: "spinner" },
    };
    expect(() => buildCatalog({ ...base, categories })).toThrow(/分類の番号 1 が重複/);
  });
  it("同じ分類で名前が重複すると止まる", () => {
    const items = {
      "x/categories/loading/items/a/item.json": { ...item, trigger: "ループ", posterAt: 0 },
      "x/categories/loading/items/b/item.json": {
        ...item,
        id: "b",
        no: 2,
        trigger: "ループ",
        posterAt: 0,
      },
    };
    expect(() => buildCatalog({ ...base, items })).toThrow(/名前「見本」が重複/);
  });
  it("実物の見本は、すべて用途の一言を持つ", () => {
    expect(c.items.filter((i) => !i.use).map((i) => i.id)).toEqual([]);
  });
  it("移った分類の古い番号を使い回すと止まる", () => {
    const loading = base.categories["x/categories/loading/category.json"];
    const categories = {
      ...base.categories,
      "x/categories/spinner/category.json": {
        ...loading,
        id: "spinner",
        no: 2,
        movedFrom: [{ group: loading.group, no: 1 }],
      },
    };
    expect(() => buildCatalog({ ...base, categories })).toThrow(/分類の番号 1 が重複/);
  });
  it("見本の HTML / CSS が許可リストに外れると止まる", () => {
    const categories = {
      "x/categories/color/category.json": {
        ...base.categories["x/categories/loading/category.json"],
        id: "color",
        renderMode: "swatch",
      },
    };
    const items = {
      "x/categories/color/items/a/item.json": { ...item, params: { hex: "#ff0000" } },
    };
    const dir = "x/categories/color/items/a/";
    expect(() =>
      buildCatalog({
        ...base,
        categories,
        items,
        markups: { [`${dir}markup.html`]: '<img src="x" onerror="alert(1)">' },
        styles: { [`${dir}style.css`]: "@import url(https://example.com/x.css);" },
      }),
    ).toThrow(/html-element[\s\S]*html-event[\s\S]*css-atrule/);
  });
  it("描画方式の params の形が違うと止まる", () => {
    const categories = {
      "x/categories/color/category.json": {
        ...base.categories["x/categories/loading/category.json"],
        id: "color",
        renderMode: "swatch",
      },
    };
    const items = {
      "x/categories/color/items/a/item.json": { ...item, params: { hex: "red" } },
    };
    expect(() => buildCatalog({ ...base, categories, items })).toThrow(/params/);
  });
  it("書体はライセンスの項目と書体分類（決められた語）がないと止まる", () => {
    const categories = {
      "x/categories/font/category.json": {
        ...base.categories["x/categories/loading/category.json"],
        id: "font",
        renderMode: "type-specimen",
        attributes: [{ key: "typeface", type: "enum", vocab: "typeface", source: "manual" }],
      },
    };
    const vocab = { ...base.vocab, typeface: ["明朝"] };
    const params = { family: "X", package: "x", weights: [400], familyWeights: 1 };
    const font = {
      license: "SIL Open Font License 1.1",
      source: "https://example.com/",
      copyright: "c",
      version: "1",
      verifiedAt: "2026-12-13",
      desktopDownload: "https://example.com/",
      web: "yes",
      print: "yes",
      pdfEmbed: "yes",
      logo: "yes",
      outline: "yes",
      goods: "yes",
      redistribute: "conditional",
    };
    const at = (x: object) => ({
      "x/categories/font/items/a/item.json": { ...item, params, ...x },
    });
    const build = (x: object) => buildCatalog({ ...base, vocab, categories, items: at(x) });
    expect(() => build({ font, attrs: { typeface: "明朝" } })).not.toThrow();
    expect(() => build({ attrs: { typeface: "明朝" } })).toThrow(/ライセンス/);
    expect(() => build({ font })).toThrow(/typeface/);
    expect(() => build({ font, attrs: { typeface: "おしゃれ" } })).toThrow(/決められた語/);
  });
});
