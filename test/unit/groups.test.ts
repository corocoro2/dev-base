import { describe, expect, it } from "vitest";
import { catalog, MAX_GROUPS } from "../../src/lib/catalog";

describe("大分類データ", () => {
  const c = catalog();
  it("大分類は上限以内（要件 §4.1・ADR 0014）", () => {
    expect(c.groups.length).toBeLessThanOrEqual(MAX_GROUPS);
  });
  it("番号と ID が重複しない", () => {
    const nos = c.groups.map((g) => g.no);
    const ids = c.groups.map((g) => g.id);
    expect(new Set(nos).size).toBe(nos.length);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("1つの大分類の小分類は15以下（超えたら会議で分割を検討）", () => {
    for (const g of c.groups)
      expect(c.categories.filter((x) => x.group === g.id).length).toBeLessThanOrEqual(15);
  });
});
