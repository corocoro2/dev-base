import { expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { readingOf, seeAlso } from "../../src/lib/see";

it("ほかの呼び名は、すべて読みが決まっている", () => {
  const words = catalog().categories.flatMap((c) => c.aliases);
  expect(words.filter((w) => readingOf(w) === undefined)).toEqual([]);
});

it("同じ呼び名の分類はまとめ、分類の名前と同じ言葉は出さない", () => {
  const see = seeAlso([
    { name: "タブ", aliases: ["切り替え"] },
    { name: "画面切替", aliases: ["切り替え", "タブ"] },
  ]);
  expect(see.map((s) => [s.word, s.reading, s.to.map((c) => c.name)])).toEqual([
    ["切り替え", "きりかえ", ["タブ", "画面切替"]],
  ]);
});
