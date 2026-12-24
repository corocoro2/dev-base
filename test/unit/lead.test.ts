import { describe, expect, it } from "vitest";
import { catalog, crossCheck, listedItems } from "../../src/lib/catalog";

const c = catalog();
const cat = c.categories.find((x) => x.id === "button");

describe("一覧の並び", () => {
  it("先頭に置く見本のあとは番号順で、抜けも重なりもない", () => {
    if (!cat) throw new Error("ボタンの分類がない");
    const l = listedItems(c, cat);
    expect(l.slice(0, 3).map((i) => i.id)).toEqual(cat.lead);
    const rest = l.slice(3).map((i) => i.no);
    expect(rest).toEqual([...rest].sort((a, b) => a - b));
    expect(new Set(l).size).toBe(cat.targetCount);
  });
  it("ほかの分類の見本を先頭に置くと、誤りになる", () => {
    const categories = c.categories.map((x) => (x.id === "button" ? { ...x, lead: ["cd01"] } : x));
    expect(crossCheck({ ...c, categories })).toEqual([
      "button: 先頭に置く見本「cd01」がこの分類にありません",
    ]);
  });
});
