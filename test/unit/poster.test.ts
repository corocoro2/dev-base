import { describe, expect, it } from "vitest";
import { DECISIONS, decisionsAt, levelAt, makeWater, push, stepWater } from "../../src/lib/poster";

describe("ポスターの決めごと", () => {
  it("完成形から始まり、全部外してから1つずつ足す", () => {
    expect(decisionsAt(0)).toEqual([...DECISIONS]);
    expect(decisionsAt(1)).toEqual([]);
    expect(decisionsAt(2)).toEqual(["space"]);
    expect(decisionsAt(DECISIONS.length + 2)).toEqual([...DECISIONS]);
  });
});

describe("湯の波", () => {
  it("押した所から離れた所へ伝わり、やがて静まる", () => {
    const w = makeWater(65);
    push(w, 0.5, 20);
    expect(levelAt(w, 0.8)).toBe(0);
    let far = 0;
    for (let i = 0; i < 120; i++) {
      stepWater(w);
      far = Math.max(far, Math.abs(levelAt(w, 0.8)));
    }
    expect(far).toBeGreaterThan(0.5);
    for (let i = 0; i < 2000; i++) stepWater(w);
    expect(Math.max(...w.h.map(Math.abs))).toBeLessThan(0.01);
  });
});
