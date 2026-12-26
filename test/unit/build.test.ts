import { describe, expect, it } from "vitest";
import {
  addSection,
  BUILD_CATEGORIES,
  key,
  MOTIONS,
  motionOf,
  moveSection,
  PARTS,
  SPEEDS,
  sections,
  sectionsFromHearing,
  withSections,
} from "../../src/lib/build";
import { loadCatalog } from "../../src/lib/catalog";
import { contrast } from "../../src/lib/color";
import { lchOf } from "../../src/lib/color/lite";
import { EXAMPLES, examplePicks } from "../../src/lib/examples";
import { recolor, recolorVars } from "../../src/lib/recolor";
import { DEFAULT_PICK, decodeShare, encodeShare } from "../../src/lib/share";

const c = loadCatalog();

describe("組み立てる：区画", () => {
  it("区画の分類はすべてカタログにあり、始められる完成例の区画はどれも選べる", () => {
    for (const id of BUILD_CATEGORIES)
      expect(
        c.categories.some((x) => x.id === id),
        id,
      ).toBe(true);
    for (const e of EXAMPLES)
      expect(sections(examplePicks(e)), e.id).toEqual(e.blocks.map(([k]) => k));
  });
  it("足す・動かす・外す", () => {
    expect(addSection(["hero", "cta"], "price")).toEqual(["hero", "price", "cta"]);
    expect(addSection(["price"], "hero")).toEqual(["hero", "price"]);
    expect(addSection(["hero"], "hero")).toEqual(["hero"]);
    expect(moveSection(["hero", "price"], "price", -1)).toEqual(["price", "hero"]);
    expect(moveSection(["hero", "price"], "hero", -1)).toEqual(["hero", "price"]);
    expect(sections(withSections({}, []))).toEqual([]);
  });
  it("ヒアリングで必要にしたページが、区画になる", () => {
    const a = { pages: { s: "d" as const, v: ["price=y", "access=y", "faq=y", "news=n"] } };
    expect(sectionsFromHearing(a)).toEqual(["hero", "price", "access"]);
    expect(sectionsFromHearing({})).toBeNull();
    const ok = new Set(PARTS.map((p) => p.key));
    for (const k of sectionsFromHearing(a) ?? []) expect(ok.has(k)).toBe(true);
  });
  it("動き・時間・会社の色も URL で渡せる", () => {
    for (const m of MOTIONS)
      for (const s of SPEEDS) {
        const picks = { [key("motion")]: m.id, [key("speed")]: s.id, [key("own")]: "1f57ad" };
        const back = decodeShare(encodeShare({ favorites: [], picks }, DEFAULT_PICK), DEFAULT_PICK);
        expect(back?.picks).toEqual(picks);
      }
    expect(motionOf({ [key("motion")]: "x" })).toBe("none");
  });
});

describe("組み立てる：色をそろえる", () => {
  it("明るさは変えず色相だけを寄せ、白・黒・灰は動かさない", () => {
    const css =
      ".a{color:var(--k1, #c22f22);background:var(--k2, #f0f0f0)}.b{color:var(--k1, #c22f22)}";
    const map = recolor(css, "", { main: "#1f57ad", accent: "#8c6f5a" });
    const to = map.get("#c22f22") as string;
    expect(Math.abs(lchOf(to).l - lchOf("#c22f22").l)).toBeLessThan(0.02);
    expect(Math.abs(lchOf(to).h - lchOf("#1f57ad").h)).toBeLessThan(4);
    expect(map.has("#f0f0f0")).toBe(false);
    expect(recolorVars(css, map)).toEqual([["--k1", to]]);
  });
  it("カタログの見本で、読める組み合わせ（7 以上）が 4.5 を切らない", () => {
    // 見本の中の「文字と地」を機械で選べないので、明るさの差が大きい組をすべて確かめる
    const items = c.items.filter((i) => BUILD_CATEGORIES.includes(i.category));
    const bad: string[] = [];
    for (const it of items) {
      const map = recolor(it.css, it.html, { main: "#7a1f2b", accent: "#0e7c74" });
      const all = [...new Set([...map.keys(), "#ffffff", "#22252b"])];
      for (const a of all)
        for (const b of all)
          if (a < b && contrast(a, b) >= 7 && contrast(map.get(a) ?? a, map.get(b) ?? b) < 4.5)
            bad.push(`${it.id} ${a} ${b}`);
    }
    expect(bad).toEqual([]);
  });
});
