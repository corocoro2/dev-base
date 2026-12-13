import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import {
  durationMs,
  isInfinite,
  isScrollLinked,
  keyframeProperties,
  motionProperties,
  toMs,
  transitionProperties,
} from "../../src/lib/extract";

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
    // スクロール連動は時間でなくスクロール量で進む
    if (!isScrollLinked(item.css)) expect(durationMs(item.css)).toBeGreaterThan(0);
    const props = motionProperties(item.css);
    expect(props.length).toBeGreaterThan(0);
    // 決められた語（cssProperty）以外のプロパティを使っていない。all は禁止
    for (const p of props) expect(c.vocab.cssProperty).toContain(p);
  });

  // 点滅の禁止（visual.md §2 共通ルール）：明るさが変わる繰り返しは 1 周期 800ms 以上
  const bright = ["opacity", "color", "background-color", "filter", "border-color"];
  const loops = motion.filter((i) => isInfinite(i.css));
  it.each(loops.map((i) => [i.id, i] as const))("%s は点滅にならない", (_, item) => {
    if (keyframeProperties(item.css).some((p) => bright.includes(p)))
      expect(durationMs(item.css)).toBeGreaterThanOrEqual(800);
  });
});

describe("transition のプロパティ", () => {
  it("省略形と個別指定", () => {
    expect(transitionProperties(".a{transition:transform 1s,opacity 2s ease}")).toEqual([
      "transform",
      "opacity",
    ]);
    expect(transitionProperties(".a{transition-property:clip-path}")).toEqual(["clip-path"]);
  });
  it("cubic-bezier の中のカンマで切らない", () => {
    expect(
      transitionProperties(".a{transition:transform 350ms cubic-bezier(.3,1.8,.5,1)}"),
    ).toEqual(["transform"]);
  });
  it("プロパティを書かない省略形は all", () => {
    expect(transitionProperties(".a{transition:200ms}")).toEqual(["all"]);
  });
  it("transition-duration だけはプロパティに数えない", () => {
    expect(transitionProperties(".a{transition-duration:0s}")).toEqual([]);
  });
  it("独自プロパティは動かすプロパティに数えない", () => {
    expect(motionProperties("@keyframes a{to{--x:1;opacity:1}}")).toEqual(["opacity"]);
  });
});

describe("スクロール連動", () => {
  it("animation-timeline が scroll() か view() なら連動", () => {
    expect(isScrollLinked(".a{animation:x linear both;animation-timeline:view()}")).toBe(true);
    expect(isScrollLinked(".a{animation-timeline: scroll(nearest block)}")).toBe(true);
    expect(isScrollLinked(".a{animation:x 1s}")).toBe(false);
  });
});
