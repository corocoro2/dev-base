import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { byGojuon, rowOf } from "../../src/lib/gojuon";

describe("五十音", () => {
  it.each([
    ["あいこん", "あ"],
    ["ぐらでーしょん", "か"],
    ["ぱんくず", "は"],
    ["ゔぁ", "あ"],
    ["をかし", "わ"],
    ["abc", "他"],
  ])("%s は %s 行", (r, row) => {
    expect(rowOf(r)).toBe(row);
  });
  it("行の中は読みの順、行は あ→わ の順", () => {
    const rows = byGojuon([{ reading: "かげ" }, { reading: "あいこん" }, { reading: "かーど" }]);
    expect(rows.map(([r]) => r)).toEqual(["あ", "か"]);
    expect(rows[1]?.[1].map((x) => x.reading)).toEqual(["かーど", "かげ"]);
  });
  it("全分類がどこかの行に入る（「他」は無い）", () => {
    const rows = byGojuon(catalog().categories);
    expect(rows.some(([r]) => r === "他")).toBe(false);
    expect(rows.flatMap(([, l]) => l).length).toBe(catalog().categories.length);
  });
});
