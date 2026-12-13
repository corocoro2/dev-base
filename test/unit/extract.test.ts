import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { durationMs, isInfinite, keyframeProperties, toMs } from "../../src/lib/extract";

describe("時間の読み取り", () => {
  it.each([
    ["900ms", 900],
    ["1.2s", 1200],
    [".5s", 500],
    ["linear", undefined],
  ])("%s → %s", (v, ms) => expect(toMs(v)).toBe(ms));

  it("省略形の最初の時間が長さ。遅延は数えない", () => {
    expect(durationMs(".a{animation:r 900ms 2s linear infinite}")).toBe(900);
  });
  it("複数あれば最大", () => {
    expect(durationMs(".a{animation:a 1s,b 300ms}.b{transition:color 1.4s}")).toBe(1400);
  });
  it("個別指定も読む", () => {
    expect(durationMs(".a{animation-duration:250ms}")).toBe(250);
  });
  it("無ければ undefined", () => {
    expect(durationMs(".a{color:red}")).toBeUndefined();
  });
});

describe("キーフレームのプロパティ", () => {
  it("出現順・重複なし", () => {
    const css =
      "@keyframes a{0%{transform:scale(1);opacity:0}to{transform:none}}@keyframes b{50%{opacity:1;background-color:red}}";
    expect(keyframeProperties(css)).toEqual(["transform", "opacity", "background-color"]);
  });
  it("繰り返し", () => {
    expect(isInfinite(".a{animation:r 1s infinite}")).toBe(true);
    expect(isInfinite(".a{animation:r 1s}")).toBe(false);
  });
});

describe("動きの見本はすべて属性が取れる", () => {
  const c = catalog();
  const motion = c.items.filter(
    (i) => c.categories.find((x) => x.id === i.category)?.renderMode === "motion",
  );
  it.each(motion.map((i) => [i.id, i] as const))("%s", (_, item) => {
    expect(durationMs(item.css)).toBeGreaterThan(0);
    const props = keyframeProperties(item.css);
    expect(props.length).toBeGreaterThan(0);
    // 決められた語（cssProperty）以外のプロパティを使っていない
    for (const p of props) expect(c.vocab.cssProperty).toContain(p);
  });
});
