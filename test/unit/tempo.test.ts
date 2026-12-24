import { expect, it } from "vitest";
import { BENCHES, curve, spring } from "../../src/lib/tempo";

it("動き比べ：名前が重ならず、長さは短い順に並ぶ", () => {
  for (const b of BENCHES) expect(new Set(b.rows.map((r) => r.name)).size).toBe(b.rows.length);
  const ms = BENCHES[0]?.rows.map((r) => r.ms ?? 0) ?? [];
  expect(ms).toEqual([...ms].sort((a, b) => a - b));
});

it("ばねは0から始まり、行き過ぎて、1で終わる", () => {
  const v = spring().slice(7, -1).split(",").map(Number);
  expect(v[0]).toBe(0);
  expect(v.at(-1)).toBe(1);
  expect(Math.max(...v)).toBeGreaterThan(1);
});

it("速さの線は左下から右上へ引く", () => {
  expect(curve("linear")).toBe("M0 100C0 100 100 0 100 0");
  expect(curve("cubic-bezier(0.2, 0, 0, 1)")).toBe("M0 100C20 100 0 0 100 0");
});
