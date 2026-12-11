// 紙の単位の換算と丸め。Web の px からの自動換算はしない（要件 §6）。ここは紙の値どうしの換算だけ
export const MM_PER_PT = 25.4 / 72; // 1pt = 0.3528mm
export const MM_PER_Q = 0.25; // 1Q = 1歯 = 0.25mm

export const ptToMm = (pt: number): number => pt * MM_PER_PT;
export const mmToPt = (mm: number): number => mm / MM_PER_PT;
export const qToMm = (q: number): number => q * MM_PER_Q;
export const mmToQ = (mm: number): number => mm / MM_PER_Q;
export const ptToQ = (pt: number): number => mmToQ(ptToMm(pt));
export const qToPt = (q: number): number => mmToPt(qToMm(q));

const roundTo = (v: number, step: number): number => Math.round(v / step) * step;

/** 丸め規則：pt は 0.5 刻み、Q（歯）は整数、mm は 0.5 刻み */
export const roundPt = (v: number): number => roundTo(v, 0.5);
export const roundQ = (v: number): number => Math.round(v);
export const roundMm = (v: number): number => roundTo(v, 0.5);

/** 紙面の警告（要件 §5.4） */
export function checkPrintText(pt: number): "ok" | "warn" | "error" {
  if (pt < 6) return "error";
  if (pt < 7) return "warn";
  return "ok";
}
export function checkPrintLine(mm: number): "ok" | "warn" {
  return mm < 0.1 ? "warn" : "ok";
}
