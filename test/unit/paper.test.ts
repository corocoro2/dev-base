import { describe, expect, it } from "vitest";
import { A_SIZES, areaRatio, B_SIZES, halve } from "../../src/lib/paper";

describe("用紙の大きさ", () => {
  it("n 番の長辺は n+1 番の短辺の2倍に近い（半分に切ると次の判）", () => {
    for (const s of [A_SIZES, B_SIZES])
      for (let i = 0; i < s.length - 1; i++) {
        const a = s[i];
        const b = s[i + 1];
        if (!a || !b) continue;
        expect(Math.abs(a.w - b.h)).toBeLessThanOrEqual(1);
        expect(Math.abs(a.h / 2 - b.w)).toBeLessThanOrEqual(1);
      }
  });

  it("半分ずつの配置は 0 番の中に収まり、重ならない", () => {
    const p = halve(A_SIZES);
    expect(p.map((x) => x.name)).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7"]);
    for (const r of p) {
      expect(r.x + r.pw).toBeLessThanOrEqual(1189 + 0.01);
      expect(r.y + r.ph).toBeLessThanOrEqual(841 + 0.01);
    }
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i];
        const b = p[j];
        if (!a || !b) continue;
        const overlap =
          a.x < b.x + b.pw - 0.01 &&
          b.x < a.x + a.pw - 0.01 &&
          a.y < b.y + b.ph - 0.01 &&
          b.y < a.y + a.ph - 0.01;
        expect(overlap).toBe(false);
      }
  });

  it("面積の比", () => {
    const [a3, a4] = [A_SIZES[3], A_SIZES[4]];
    if (!a3 || !a4) throw new Error();
    expect(areaRatio(a3, a4)).toBe(2);
  });
});
