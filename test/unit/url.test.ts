import { describe, expect, it } from "vitest";
import data from "../../catalog/groups.json";

describe("大分類データ", () => {
  it("大分類は10個以内（要件 §4.1）", () => {
    expect(data.groups.length).toBeLessThanOrEqual(10);
  });
  it("番号と ID が重複しない", () => {
    const nos = data.groups.map((g) => g.no);
    const ids = data.groups.map((g) => g.id);
    expect(new Set(nos).size).toBe(nos.length);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("1つの大分類の小分類は15以下（超えたら会議で分割を検討）", () => {
    for (const g of data.groups) expect(g.categories.length).toBeLessThanOrEqual(15);
  });
});
