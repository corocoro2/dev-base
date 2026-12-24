import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { checkHtml } from "../../src/lib/guard";
import { svgFile } from "../../src/lib/svgfile";

const c = catalog();

describe("SVG ファイル", () => {
  it("小さな絵はすべて保存でき、CSS の変数や class に頼らない", () => {
    const items = c.items.filter((i) => i.category === "spot");
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) {
      const svg = svgFile(i);
      expect(svg, i.id).toBeDefined();
      expect(svg, i.id).toMatch(
        /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="\d+" height="\d+"/,
      );
      expect(svg, i.id).not.toMatch(/var\(| class=/);
    }
  });
  it("CSS だけで描いた模様や、ほかの分類は対象にしない", () => {
    const of = (id: string) => c.items.find((i) => i.id === id);
    const [css, svg, other] = [of("pt01"), of("pt17"), of("ic01")];
    expect(css && svgFile(css)).toBeUndefined();
    expect(svg && svgFile(svg)).toContain('fill="url(#pt17)"');
    expect(other && svgFile(other)).toBeUndefined();
  });
});

describe("塗りの参照", () => {
  it("同じ SVG の中の #id だけを許す", () => {
    expect(checkHtml('<svg><rect fill="url(#a)"/></svg>')).toEqual([]);
    expect(checkHtml('<svg><rect fill="url(https://example.com/a.svg#a)"/></svg>')).toHaveLength(1);
  });
});
