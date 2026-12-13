import { describe, expect, it } from "vitest";
import { pushRecent, toggleIn } from "../../src/lib/store";

describe("お気に入り・最近見た", () => {
  it("付け外し", () => {
    expect(toggleIn(["a"], "b")).toEqual([["a", "b"], true]);
    expect(toggleIn(["a", "b"], "a")).toEqual([["b"], false]);
  });
  it("最近見たは先頭へ入れ直し、上限で切る", () => {
    expect(pushRecent(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
    expect(pushRecent(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });
});
