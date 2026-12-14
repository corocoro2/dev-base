import { describe, expect, it } from "vitest";
import { fromOklch, oklch } from "../../src/lib/color";
import { hexOf, lchOf } from "../../src/lib/color/lite";
import { contrast } from "../../src/lib/color/wcag";
import { unpackDress } from "../../src/lib/dress-pack";
import {
  PALETTE_ROLES,
  paletteCss,
  paletteDress,
  paletteId,
  proposalFromId,
  proposals,
  RELATIONS,
  toHex6,
} from "../../src/lib/palette";

const SAMPLES = [
  "#8c6f5a",
  "#1f6feb",
  "#e4002b",
  "#ffd400",
  "#00a86b",
  "#777777",
  "#000000",
  "#ffffff",
];

describe("lite の OKLCH", () => {
  it("culori と同じ値になる", () => {
    for (const hex of SAMPLES) {
      const a = lchOf(hex);
      const b = oklch(hex);
      expect(a.l).toBeCloseTo(b.l, 4);
      expect(a.c).toBeCloseTo(b.c, 4);
      if (b.c > 0.01) expect(Math.abs(((a.h - b.h + 540) % 360) - 180)).toBeLessThan(0.1);
      expect(hexOf(a)).toBe(hex);
    }
  });
  it("色域の外は彩度だけを落とす（culori とほぼ同じ）", () => {
    for (const h of [0, 60, 140, 200, 260, 320]) {
      const x = { l: 0.7, c: 0.4, h };
      const mine = lchOf(hexOf(x));
      const ref = oklch(fromOklch(x));
      expect(mine.l).toBeCloseTo(ref.l, 1);
      expect(Math.abs(mine.c - ref.c)).toBeLessThan(0.02);
    }
  });
});

describe("配色案", () => {
  it("toHex6 は短い形と # なしを受け付け、それ以外は null", () => {
    expect(toHex6("ABC")).toBe("#aabbcc");
    expect(toHex6("#1F6FEB")).toBe("#1f6feb");
    expect(toHex6("red")).toBeNull();
    expect(proposals("nope")).toEqual([]);
  });
  it("関係ごとに 7 色の案が出て、メインは選んだ色のまま", () => {
    for (const hex of SAMPLES) {
      const ps = proposals(hex);
      expect(ps).toHaveLength(RELATIONS.length);
      for (const p of ps) {
        expect(Object.keys(p.colors)).toHaveLength(PALETTE_ROLES.length);
        expect(p.colors.main).toBe(hex);
        for (const v of Object.values(p.colors)) expect(v).toMatch(/^#[0-9a-f]{6}$/);
        // 地と文字はどの色でも本文に使える
        expect(contrast(p.colors.ink, p.colors.base)).toBeGreaterThanOrEqual(4.5);
        // 差し色は部品に使えるコントラスト
        expect(contrast(p.colors.accent, p.colors.base)).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("色相の関係が角度どおり", () => {
    const ps = proposals("#1f6feb");
    const h = lchOf("#1f6feb").h;
    const diff = (a: string) => (lchOf(a).h - h + 360) % 360;
    const by = (id: string) => ps.find((p) => p.relation.id === id)?.colors;
    expect(diff(by("comp")?.accent ?? "")).toBeCloseTo(180, -1);
    expect(diff(by("triad")?.sub ?? "")).toBeCloseTo(120, -1);
    expect(diff(by("near")?.sub ?? "")).toBeCloseTo(30, -1);
  });
  it("着せ替えにすると見本の点検を満たし、ID から同じ案に戻る", () => {
    for (const hex of SAMPLES) {
      proposals(hex).forEach((p, i) => {
        const v = paletteDress(p);
        expect(Object.keys(v)).toHaveLength(8);
        for (const x of Object.values(v))
          expect(x).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
        const id = paletteId(hex, i);
        expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(proposalFromId(id)?.colors).toEqual(p.colors);
        const light = (k: string) => (v[`--dc-${k}`] ?? "").slice(11, 18);
        expect(contrast(light("main"), light("surface"))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(light("on-main"), light("main"))).toBeGreaterThanOrEqual(4.5);
      });
    }
    expect(proposalFromId("pl-zzzzzz-1")).toBeNull();
    expect(unpackDress("x")).toBeNull();
  });
  it("CSS 変数として書き出せる", () => {
    const css = paletteCss(proposals("#8c6f5a")[0] as never);
    expect(css).toContain("--brand-main: #8c6f5a;");
    expect(css.match(/--brand-/g)).toHaveLength(7);
  });
});

import { readFileSync } from "node:fs";
import { excerpt } from "../../src/lib/made";

describe("このサイトの作り：抜き出し", () => {
  it("印の間だけを、字下げをそろえて返す", () => {
    const src = "a\n  /* @made:x */\n    .a {\n      b: c;\n    }\n  /* @made:end */\nz";
    expect(excerpt(src, "x")).toBe(".a {\n  b: c;\n}");
    expect(() => excerpt(src, "y")).toThrow();
  });
  it("サイトのソースに印がそろっている", () => {
    const files: [string, string][] = [
      ["src/components/FavButton.astro", "fav"],
      ["src/components/Tree.astro", "current"],
      ["src/scripts/tree.ts", "tree"],
      ["src/scripts/devices.ts", "devices"],
      ["src/pages/hearing/[purpose].astro", "qin"],
      ["src/lib/color/lite.ts", "gamut"],
    ];
    for (const [f, id] of files)
      expect(excerpt(readFileSync(f, "utf8"), id).length).toBeGreaterThan(40);
  });
});
