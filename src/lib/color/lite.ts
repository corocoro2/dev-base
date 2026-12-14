// OKLCH の行き来とコントラスト補正（ブラウザでも動かすので、色ライブラリは使わない）
import { contrast, fromLinear, linearFromOklab, luminance, oklab, toLinear } from "./wcag";

export interface Lch {
  l: number;
  c: number;
  h: number;
}

/** #rrggbb → OKLCH（h は度。無彩色では 0） */
export function lchOf(hex: string): Lch {
  const [l, a, b] = oklab(toLinear(hex));
  const c = Math.hypot(a, b);
  const h = c < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return { l, c, h };
}

function linearOf({ l, c, h }: Lch): [number, number, number] {
  const r = (h * Math.PI) / 180;
  return linearFromOklab([l, c * Math.cos(r), c * Math.sin(r)]);
}

const inside = (v: [number, number, number]) => v.every((x) => x >= -1e-4 && x <= 1 + 1e-4);

const hex2 = (v: number) =>
  Math.round(Math.min(1, Math.max(0, fromLinear(v))) * 255)
    .toString(16)
    .padStart(2, "0");

// @made:gamut
/** OKLCH → #rrggbb。色域の外なら色相と明度を保ったまま彩度だけを落として収める */
export function hexOf(x: Lch): string {
  const l = Math.min(1, Math.max(0, x.l));
  let c = Math.max(0, x.c);
  if (!inside(linearOf({ l, c, h: x.h }))) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inside(linearOf({ l, c: mid, h: x.h }))) lo = mid;
      else hi = mid;
    }
    c = lo;
  }
  return `#${linearOf({ l, c, h: x.h }).map(hex2).join("")}`;
}
// @made:end

/** 背景に対して need を満たすまで明度だけを動かす（すでに満たしていればそのまま） */
export function fitContrast(fg: string, bg: string, need: number): string {
  if (contrast(fg, bg) >= need) return fg;
  const base = lchOf(fg);
  const darker = luminance(bg) > 0.18;
  for (let step = 1; step <= 100; step++) {
    const l = darker ? base.l - step * 0.01 : base.l + step * 0.01;
    if (l < 0 || l > 1) break;
    const cand = hexOf({ ...base, l });
    if (contrast(cand, bg) >= need) return cand;
  }
  return darker ? "#000000" : "#ffffff";
}
