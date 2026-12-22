import { describe, expect, it } from "vitest";
import { DEFAULT_PICK } from "../../src/lib/preview";
import {
  decodeShare,
  encodeShare,
  mergeFavorites,
  SHARE_MAX,
  withoutScope,
} from "../../src/lib/share";

const D = DEFAULT_PICK;

describe("受け渡し用の URL", () => {
  it("書いて読むと元に戻る", () => {
    const s = {
      favorites: ["c01", "bt04", "tab01"],
      picks: { "web-top:bg": "c01", "web-top:ink": D, "a4-notice:heading": "hg01" },
    };
    const hash = encodeShare(s, D);
    expect(hash).toBe(
      "#v=1&f=c01.bt04.tab01&p=web-top~bg~c01.web-top~ink~_.a4-notice~heading~hg01",
    );
    expect(decodeShare(hash, D)).toEqual(s);
  });
  it("プレビューの区画の並びも書いて読める", () => {
    const s = { favorites: [], picks: { "web-top:blocks": "hero-feature-team-cta" } };
    expect(decodeShare(encodeShare(s, D), D)).toEqual(s);
  });
  it("見本IDと割り当て以外（自由な文字）は書かない・読まない", () => {
    const hash = encodeShare(
      {
        favorites: ["c01", "株式会社サンプル", "a b", "x@example.com"],
        picks: { "web-top:bg": "山田" },
      },
      D,
    );
    expect(hash).toBe("#v=1&f=c01");
    expect(
      decodeShare("#v=1&f=c01.%E5%B1%B1.<script>&p=web-top~bg~a%20b.web-top~ink~c05~x", D),
    ).toEqual({
      favorites: ["c01"],
      picks: {},
    });
  });
  it("版が違う・空のときは読まない", () => {
    expect(decodeShare("#v=2&f=c01", D)).toBeNull();
    expect(decodeShare("#f=c01", D)).toBeNull();
    expect(decodeShare("#v=1&f=", D)).toBeNull();
    expect(decodeShare("", D)).toBeNull();
    expect(decodeShare("#top", D)).toBeNull();
  });
  it("重複を除き、数に上限がある", () => {
    const many = Array.from({ length: SHARE_MAX + 50 }, (_, i) => `c${i}`);
    const r = decodeShare(encodeShare({ favorites: [...many, "c1"], picks: {} }, D), D);
    expect(r?.favorites.length).toBe(SHARE_MAX);
    expect(decodeShare("#v=1&f=c01.c01.c02", D)?.favorites).toEqual(["c01", "c02"]);
  });
  it("足すときは今のお気に入りが先", () => {
    expect(mergeFavorites(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });
});

describe("見せる分類を絞る URL", () => {
  it("分類だけの URL を書いて読める", () => {
    const hash = encodeShare({ favorites: [], picks: {}, scope: ["color", "button", "a b"] }, D);
    expect(hash).toBe("#v=1&k=color.button");
    expect(decodeShare(hash, D)).toEqual({ favorites: [], picks: {}, scope: ["color", "button"] });
  });
  it("k だけを外し、お気に入りは残す", () => {
    expect(withoutScope("#v=1&k=color")).toBe("");
    expect(withoutScope("#v=1&f=c01&k=color")).toBe("#v=1&f=c01");
    expect(withoutScope("#v=1&f=&p=web-top~bg~c01&k=color")).toBe("#v=1&f=&p=web-top~bg~c01");
  });
});
