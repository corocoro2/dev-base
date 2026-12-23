import { describe, expect, it } from "vitest";
import { ICONSET, iconSvg } from "../../src/lib/iconset";

const all = ICONSET.flatMap((g) => g.icons);

describe("1つずつ使うアイコン", () => {
  it("名前も形も重ならない", () => {
    expect(new Set(all.map((i) => i.name)).size).toBe(all.length);
    expect(new Set(all.map((i) => i.d)).size).toBe(all.length);
  });
  it("path の書き方が正しく、絶対座標は 24 の枠に収まる", () => {
    for (const { name, d } of all) {
      expect(d, name).toMatch(/^M[\d\sMmLlHhVvCcSsQqTtAaZz.,-]+$/);
      for (const m of d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g))
        for (const v of [m[1], m[2]]) {
          expect(Number(v), name).toBeGreaterThanOrEqual(1);
          expect(Number(v), name).toBeLessThanOrEqual(23);
        }
    }
  });
  it("持ち帰る SVG は単体で表示できる", () => {
    const svg = iconSvg("M5 12h14");
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('stroke="currentColor"');
  });
});
