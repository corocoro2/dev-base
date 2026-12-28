import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { DEFAULT_PICK, decodeShare } from "../../src/lib/share";
import {
  differ,
  firstPicks,
  mix,
  readTry,
  TRY_CATEGORIES,
  TRY_PARTS,
  tryHash,
  tryLink,
} from "../../src/lib/try";

const open = (hash: string) => readTry(decodeShare(hash, DEFAULT_PICK)?.picks ?? {});

describe("テストページの割り当て", () => {
  it("はじめの見本は、どれもその分類にある", () => {
    const items = catalog().items;
    for (const p of TRY_PARTS)
      expect(items.find((x) => x.id === p.first)?.category, p.cat).toBe(p.cat);
    expect(new Set(TRY_CATEGORIES).size).toBe(TRY_CATEGORIES.length);
  });
  it("A と B が URL で往復する", () => {
    const a = mix(firstPicks(), { button: "bt51", "price-section": "prs03", headFont: "fn07" });
    const b = mix(a, { button: "bt12", scheme: "" });
    const got = open(tryHash({ a, b }));
    expect(got.a).toEqual(a);
    expect(got.b).toEqual(b);
    expect(got.b?.scheme).toBeUndefined();
  });
  it("B が無ければ B は開かない。A と同じ B は開く", () => {
    const a = mix(firstPicks(), { button: "bt51" });
    expect(open(tryHash({ a })).b).toBeUndefined();
    expect(open(tryHash({ a, b: a })).b).toEqual(a);
  });
  it("色の組を選ぶと、自分の色は外れる", () => {
    const own = mix(firstPicks(), { own: "1f57ad" });
    expect(own.own).toBe("1f57ad");
    expect(mix(own, { scheme: "pal12" }).own).toBeUndefined();
    expect(differ(own, mix(own, { scheme: "pal12" }))).toEqual(["scheme", "own"]);
  });
  it("見本から開くリンク。使えない分類だけなら空", () => {
    const to = tryLink([
      { id: "bt51", cat: "button" },
      { id: "fn07", cat: "font" },
      { id: "bt01", cat: "button" },
    ]);
    expect(to.startsWith("try/?add#")).toBe(true);
    const a = open(to.slice(to.indexOf("#"))).a;
    expect([a.button, a.headFont]).toEqual(["bt51", "fn07"]);
    expect(tryLink([{ id: "fl01", cat: "flyer" }])).toBe("");
  });
});
