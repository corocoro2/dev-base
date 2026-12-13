import { describe, expect, it } from "vitest";
import {
  adjustForContrast,
  contrast,
  fromOklch,
  mayDullInPrint,
  normalizeHex,
  oklch,
} from "../../src/lib/color";

const r2 = (n: number) => Math.round(n * 100) / 100;

describe("コントラスト比（要件 v0.1 で計算した既知値）", () => {
  it.each([
    ["#4A3B2F", "#f2ece4", 9.14],
    ["#8c6f5a", "#f2ece4", 3.94],
    ["#ffffff", "#a7c4b2", 1.88],
    ["#3D5AFE", "#f2ece4", 4.37],
    ["#B8B0A6", "#ffffff", 2.14],
    ["#f2ece4", "#ffffff", 1.17],
    ["#000000", "#ffffff", 21],
  ])("%s / %s = %d", (a, b, want) => {
    expect(r2(contrast(a, b))).toBe(want);
  });
  it("順序に依存しない", () => {
    expect(contrast("#1f3a5f", "#fff")).toBe(contrast("#fff", "#1f3a5f"));
  });
});

describe("補正案", () => {
  it("不足する色は明度だけ動かして 4.5 を満たす", () => {
    const fixed = adjustForContrast("#8c6f5a", "#f2ece4");
    expect(contrast(fixed, "#f2ece4")).toBeGreaterThanOrEqual(4.5);
    expect(Math.abs(oklch(fixed).h - oklch("#8c6f5a").h)).toBeLessThan(6);
  });
  it("暗い背景では明るくする", () => {
    const fixed = adjustForContrast("#1f3a5f", "#17181b");
    expect(contrast(fixed, "#17181b")).toBeGreaterThanOrEqual(4.5);
    expect(oklch(fixed).l).toBeGreaterThan(oklch("#1f3a5f").l);
  });
  it("満たしていればそのまま", () => {
    expect(adjustForContrast("#22252B", "#f2ece4")).toBe("#22252b");
  });
});

describe("変換", () => {
  it("hex を正規化する", () => {
    expect(normalizeHex("#FFF")).toBe("#ffffff");
    expect(() => normalizeHex("いろ")).toThrow();
  });
  it("OKLCH と往復できる", () => {
    expect(fromOklch(oklch("#3d5afe"))).toBe("#3d5afe");
  });
  it("くすみやすさの目安", () => {
    expect(mayDullInPrint("#3d5afe")).toBe(true);
    expect(mayDullInPrint("#b8b0a6")).toBe(false);
  });
});

describe("ブラウザ用のコントラスト（色ライブラリなし）", () => {
  it("ライブラリ版と同じ値で、#rgb も読める", async () => {
    const w = await import("../../src/lib/color/wcag");
    expect(w.contrast("#777", "#ffffff")).toBeCloseTo(contrast("#777777", "#ffffff"), 10);
    expect(() => w.luminance("red")).toThrow();
  });
});
