import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { shadowValue, tokenSpecs } from "../../src/lib/tokens";

describe("数値の見本", () => {
  it("影の値は CSS の box-shadow の書き方になる", () => {
    expect(shadowValue({ x: 0, y: 2, blur: 6, spread: 0, alpha: 0.14 })).toBe(
      "0px 2px 6px 0px rgb(0 0 0 / 0.14)",
    );
    expect(shadowValue({ x: 0, y: 2, blur: 4, spread: 0, alpha: 0.16, inset: true })).toMatch(
      /^inset /,
    );
  });
  it("文字サイズは font-size と line-height を持ち帰る", () => {
    expect(tokenSpecs["type-scale"]?.css({ web: 16, lineHeight: 1.75, print: 9 })).toBe(
      "font-size: 16px;\nline-height: 1.75;",
    );
  });
  it("線は太さ・種類を持ち帰る", () => {
    expect(tokenSpecs.border?.css({ web: 2, print: 0.25, style: "dashed" })).toBe(
      "border: 2px dashed currentColor;",
    );
  });
  it("token-sample の分類はすべて見せ方を持つ", () => {
    const c = catalog();
    for (const cat of c.categories.filter((x) => x.renderMode === "token-sample"))
      expect(tokenSpecs[cat.id], cat.id).toBeDefined();
  });
});
