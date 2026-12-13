import { describe, expect, it } from "vitest";
import { normalizeNumber } from "../../src/lib/jump";

describe("番号の入力", () => {
  it.each([
    ["07-03-05", "07-03-05"],
    ["070305", "07-03-05"],
    ["7 3 5", "07-03-05"],
    ["7-3", "07-03"],
    ["０７－０３－０５", "07-03-05"],
    ["0703", "07-03"],
    ["7", "07"],
  ])("%s → %s", (input, out) => expect(normalizeNumber(input)).toBe(out));
  it.each(["", "abc", "1-2-3-4", "00-01", "07-100"])("%s は受け付けない", (input) =>
    expect(normalizeNumber(input)).toBeUndefined(),
  );
});
