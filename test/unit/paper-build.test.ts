import { describe, expect, it } from "vitest";
import { itemsOf, loadCatalog } from "../../src/lib/catalog";
import {
  arrange,
  BACK_MAX,
  backOf,
  PAPER_CATEGORIES,
  pkey,
  sizeFromName,
  sizeOf,
  withBack,
} from "../../src/lib/paper-build";
import { realSize } from "../../src/lib/realsize";
import { DEFAULT_PICK, decodeShare, encodeShare } from "../../src/lib/share";

const c = loadCatalog();

describe("紙を組み立てる", () => {
  it("使う分類はすべてカタログにある", () => {
    for (const id of PAPER_CATEGORIES) expect(itemsOf(c, id).length, id).toBeGreaterThan(10);
  });
  it("大きさ：名刺は向きで決まり、ほかは選んだ紙。決めていなければ A4", () => {
    expect(sizeOf({}).name).toBe("A4");
    expect(sizeOf({ [pkey("size")]: "a5" })).toMatchObject({ w: 148, h: 210 });
    expect(sizeOf({ [pkey("kind")]: "name-card" }, true)).toMatchObject({ w: 55, h: 91 });
    expect(sizeFromName("A4 巻き三つ折り")).toBe("a4");
    expect(sizeFromName("B2 ポスター")).toBeUndefined();
  });
  it("縦長の名刺を見分ける", () => {
    const of = (id: string) => itemsOf(c, "name-card").find((x) => x.id === id);
    for (const [id, w] of [
      ["nc01", 91],
      ["nc27", 55],
    ] as const) {
      const it = of(id);
      expect(it && realSize(it)?.w, id).toBe(w);
    }
  });
  it("うら面：知らない番号・重なりは捨て、数を超えない。名刺には付かない", () => {
    expect(backOf({ [pkey("back")]: "ib01-xx9-ib01-ib02" })).toEqual(["ib01", "ib02"]);
    const many = Array.from({ length: 12 }, (_, i) => `ib${i + 1}`);
    expect(backOf(withBack({}, many))).toHaveLength(BACK_MAX);
    expect(withBack({ [pkey("back")]: "ib01" }, [])).toEqual({});
    expect(backOf({ [pkey("kind")]: "name-card", [pkey("back")]: "ib01" })).toEqual([]);
  });
  it("うら面の並べ方：全部を1回ずつ使い、紙からはみ出さない", () => {
    const room = { w: 552, h: 760 };
    for (const hs of [[90], [90, 300], [200, 180, 240], [260, 300, 250, 280, 310, 240, 200, 330]]) {
      const f = arrange(hs, room);
      expect(f.rows.flat().sort()).toEqual(hs.map((_, i) => i));
      for (const r of f.rows)
        expect(r.reduce((a, i) => a + (hs[i] as number) * f.z + 38, 0)).toBeLessThanOrEqual(
          room.h + 0.01,
        );
      expect(f.cols * 284 * f.z + 32 * (f.cols - 1)).toBeLessThanOrEqual(room.w + 0.01);
    }
  });
  it("URL で渡して、同じ組み立てに戻る", () => {
    const picks = {
      [pkey("kind")]: "menu-card",
      [pkey("sheet")]: "mc02",
      [pkey("back")]: "ib04-ib14",
      [pkey("size")]: "b5",
      [pkey("own")]: "1f57ad",
      [pkey("headFont")]: "fn04",
    };
    const hash = encodeShare({ favorites: [], picks }, DEFAULT_PICK);
    expect(decodeShare(hash, DEFAULT_PICK)?.picks).toEqual(picks);
  });
});
