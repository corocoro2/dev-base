// 色の計算。コントラストは WCAG 2.2 の式を自前で実装（判定ロジックを自分たちで保証するため）
import { clampChroma, converter, formatHex, parse } from "culori/fn";
import "culori/css";
import * as wcag from "./wcag";

const toOklch = converter("oklch");
const toRgb = converter("rgb");

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** "#rrggbb" に正規化する。解釈できない値は例外 */
export function normalizeHex(input: string): string {
  const c = parse(input);
  if (!c) throw new Error(`色として解釈できません: ${input}`);
  const hex = formatHex(c);
  if (!hex) throw new Error(`色として解釈できません: ${input}`);
  return hex;
}

/** 相対輝度（WCAG 2.2）。CSS の色の書き方なら何でも受け付ける */
export function luminance(color: string): number {
  return wcag.luminance(normalizeHex(color));
}

/** コントラスト比（1〜21）。小数第2位で丸めずに返す */
export function contrast(a: string, b: string): number {
  return wcag.contrast(normalizeHex(a), normalizeHex(b));
}

export const WCAG = wcag.WCAG;

export function oklch(hex: string): Oklch {
  const c = toOklch(parse(normalizeHex(hex)));
  if (!c) throw new Error(`色として解釈できません: ${hex}`);
  return { l: c.l, c: c.c ?? 0, h: c.h ?? 0 };
}

/** OKLCH から sRGB の hex（色域外は彩度を落として収める） */
export function fromOklch({ l, c, h }: Oklch): string {
  const clamped = clampChroma({ mode: "oklch", l, c, h }, "oklch");
  return formatHex(toRgb(clamped)) ?? "#000000";
}

/**
 * 背景に対して必要なコントラストを満たすよう、明度（OKLCH の L）だけを動かした補正案を返す。
 * 色相・彩度はできるだけ保つ。すでに満たしていればそのまま返す
 */
export function adjustForContrast(fg: string, bg: string, need: number = WCAG.text): string {
  if (contrast(fg, bg) >= need) return normalizeHex(fg);
  const base = oklch(fg);
  const darker = luminance(bg) > 0.18;
  for (let step = 1; step <= 100; step++) {
    const l = darker ? base.l - step * 0.01 : base.l + step * 0.01;
    if (l < 0 || l > 1) break;
    const cand = fromOklch({ ...base, l });
    if (contrast(cand, bg) >= need) return cand;
  }
  return darker ? "#000000" : "#ffffff";
}

/** 印刷でくすみやすい色の目安（近似。厳密な判定ではない） */
export const DULL_IN_PRINT_CHROMA = 0.15;
export function mayDullInPrint(hex: string): boolean {
  return oklch(hex).c > DULL_IN_PRINT_CHROMA;
}
