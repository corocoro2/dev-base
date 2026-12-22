import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { contrast } from "../../src/lib/color/wcag";
import {
  activeSlots,
  blocksOf,
  candidatesFor,
  colorChecks,
  DEFAULT_COLORS,
  initialColorIndexes,
  onColor,
  resolveColors,
  TEMPLATES,
} from "../../src/lib/preview";

describe("プレビューのひな形", () => {
  it("枠の分類はすべてカタログにある", () => {
    const ids = new Set(catalog().categories.map((c) => c.id));
    for (const t of TEMPLATES)
      for (const s of t.slots)
        for (const c of s.categories) expect(ids, `${t.id}:${s.key}`).toContain(c);
  });
  it("既定の色どうしは、色の組み合わせの検査をすべて満たす", () => {
    for (const c of colorChecks(DEFAULT_COLORS))
      expect(c.ratio, c.label).toBeGreaterThanOrEqual(c.need);
  });
  it("メインの上の文字色は白か黒の対比が高いほう", () => {
    expect(onColor("#ffffff")).toBe("#000000");
    expect(onColor("#1f3a5f")).toBe("#ffffff");
  });
});

describe("色の枠の初期値", () => {
  it("お気に入りが無ければすべて既定", () => {
    expect(initialColorIndexes([])).toEqual({ bg: -1, ink: -1, main: -1, accent: -1 });
  });
  it("十分な対比があれば、暗い色を文字・明るい色を背景に当てる", () => {
    const r = initialColorIndexes(["#111111", "#1f3a5f", "#b5523b", "#faf7f2"]);
    expect(r.bg).toBe(3);
    expect(r.ink).toBe(0);
    expect(r.main).toBe(1);
    expect(r.accent).toBe(2);
  });
  it("背景との対比が足りない役割は既定の色にする", () => {
    // 中間の2色だけ：文字には使えない
    const hexes = ["#8c6f5a", "#a7c4b2"];
    const r = initialColorIndexes(hexes);
    expect(r.bg).toBe(1);
    expect(r.ink).toBe(-1);
    for (const role of ["main", "accent"] as const)
      if (r[role] >= 0)
        expect(contrast(hexes[r[role]] as string, hexes[1] as string)).toBeGreaterThanOrEqual(3);
  });
  it("暗い色しか無ければ背景は既定のまま", () => {
    expect(initialColorIndexes(["#202020"]).bg).toBe(-1);
  });
  it("同じ色を2つの役割に当てない", () => {
    const r = initialColorIndexes(["#000000", "#ffffff"]);
    const used = Object.values(r).filter((i) => i >= 0);
    expect(new Set(used).size).toBe(used.length);
  });
});

describe("枠の候補", () => {
  it("お気に入りが無い分類は最初の見本を既定にする", () => {
    const c = candidatesFor(
      { key: "x", label: "x", kind: "item", categories: ["a"] },
      [],
      () => "a",
      () => "a01",
    );
    expect(c).toEqual({ ids: ["a01"], fromFavorites: false });
  });
  it("分類の見本すべてを渡すと、お気に入りが無くても全部から選べる", () => {
    const slot = { key: "x", label: "x", kind: "item" as const, categories: ["a"] };
    const all = () => ["a01", "a02", "a03"];
    const none = candidatesFor(
      slot,
      [],
      () => "a",
      () => "a01",
      all,
    );
    expect(none).toEqual({ ids: ["a01", "a02", "a03"], fromFavorites: false });
    const fav = candidatesFor(
      slot,
      ["a02"],
      () => "a",
      () => "a01",
      all,
    );
    expect(fav).toEqual({ ids: ["a02"], fromFavorites: true });
  });
});

describe("区画の組み立て", () => {
  const t = TEMPLATES[0] as (typeof TEMPLATES)[number];
  const keys = (picks: Record<string, string>) => blocksOf(t, picks).map((b) => b.key);
  it("区画の枠はすべてひな形にあり、はじめの並びも区画にある", () => {
    const slots = new Set(t.slots.map((s) => s.key));
    for (const b of t.blocks ?? []) for (const k of b.slots) expect(slots).toContain(k);
    expect(keys({})).toEqual(t.start);
  });
  it("保存した並びの順に出し、重複と知らない区画は捨てる", () => {
    expect(keys({ "web-top:blocks": "news-hero-zzz-news" })).toEqual(["news", "hero"]);
    expect(keys({ "web-top:blocks": "none" })).toEqual([]);
  });
  it("書き出す枠は、出ている区画の順。ヘッダーが先、フッターが最後", () => {
    const parts = activeSlots(t, { "web-top:blocks": "team-lead" })
      .filter((s) => s.kind === "item")
      .map((s) => s.key);
    expect(parts).toEqual(["header", "team", "button", "footer"]);
  });
});

describe("4色の組", () => {
  const t = TEMPLATES[0] as (typeof TEMPLATES)[number];
  const set = { bg: "#ffffff", ink: "#111111", main: "#224488", accent: "#aa4422" };
  const ctx = (picks: Record<string, string>, favorites: string[] = []) => ({
    favorites,
    picks,
    categoryOf: (id: string) => (id.startsWith("pal") ? "scheme" : "color"),
    firstOf: () => undefined,
    hexOf: (id: string) => (id === "c1" ? "#663300" : undefined),
    schemeOf: (id: string) => (id === "pal01" ? set : undefined),
    idsOf: (c: string) => (c === "scheme" ? ["pal01"] : ["c1"]),
  });
  const hexes = (c: ReturnType<typeof ctx>) =>
    Object.fromEntries(Object.entries(resolveColors(t, c)).map(([k, v]) => [k, v.hex]));
  it("選ばなければ既定の色、選ぶと4色がまとめて入る", () => {
    expect(hexes(ctx({}))).toEqual(DEFAULT_COLORS);
    expect(hexes(ctx({ "web-top:scheme": "pal01" }))).toEqual(set);
  });
  it("役割ごとに選んだ色は、組より優先する", () => {
    const c = ctx({ "web-top:scheme": "pal01", "web-top:main": "c1" }, ["c1"]);
    expect(hexes(c)).toEqual({ ...set, main: "#663300" });
  });
  it("カタログの組はすべて、文字 7・主色 4.5・差し色 3 を満たす", () => {
    for (const i of catalog().items.filter((x) => x.category === "scheme")) {
      const p = i.params as typeof set;
      expect(contrast(p.ink, p.bg), i.id).toBeGreaterThanOrEqual(7);
      expect(contrast(p.main, p.bg), i.id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accent, p.bg), i.id).toBeGreaterThanOrEqual(3);
    }
  });
});
