import { describe, expect, it } from "vitest";
import {
  checkPrintLine,
  checkPrintText,
  mmToPt,
  ptToMm,
  ptToQ,
  qToPt,
  roundMm,
  roundPt,
  roundQ,
} from "../../src/lib/units";

describe("紙の単位", () => {
  it("13Q ≒ 9pt", () => expect(roundPt(qToPt(13))).toBe(9));
  it("9pt ≒ 13Q", () => expect(roundQ(ptToQ(9))).toBe(13));
  it("0.1mm ≒ 0.28pt", () => expect(Math.round(mmToPt(0.1) * 100) / 100).toBe(0.28));
  it("72pt = 25.4mm", () => expect(ptToMm(72)).toBeCloseTo(25.4, 10));
  it("丸め", () => {
    expect(roundPt(9.24)).toBe(9);
    expect(roundPt(9.26)).toBe(9.5);
    expect(roundMm(2.74)).toBe(2.5);
    expect(roundMm(2.76)).toBe(3);
  });
  it("紙面の警告（6pt 未満は不可、7pt 未満は注意、線 0.1mm 未満は注意）", () => {
    expect(checkPrintText(5.5)).toBe("error");
    expect(checkPrintText(6.5)).toBe("warn");
    expect(checkPrintText(7)).toBe("ok");
    expect(checkPrintLine(0.08)).toBe("warn");
    expect(checkPrintLine(0.1)).toBe("ok");
  });
});
