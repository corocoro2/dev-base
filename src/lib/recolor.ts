// 見本を、選んだ色にそろえる（組み立てる画面）。
// 見本の CSS に入っている色は var(--kN, #…) の形なので、--kN に新しい色を入れれば、作り直さずに色だけ替わる。
// 明るさは変えず、色相と鮮やかさだけを動かす（文字と地の濃さの差が崩れないように）
import { hexOf, lchOf } from "./color/lite";

/** これより色みの薄いものは白・黒・灰とみなし、動かさない */
const GRAY = 0.035;
/** いちばん使われている色と、これより色相が離れたものは2番目の色に寄せる */
const NEAR = 40;

const gap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

/** 見本の中の色 → 替えた色。css と html は見本そのもの */
export function recolor(
  css: string,
  html: string,
  to: { main: string; accent: string },
): Map<string, string> {
  const inline = [...html.matchAll(/style="([^"]*)"/g)].map((m) => m[1]).join(";");
  const used = [...`${css};${inline}`.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
  const count = new Map<string, number>();
  for (const x of used) count.set(x, (count.get(x) ?? 0) + 1);
  const chroma = [...count]
    .map(([hex, n]) => ({ hex, n, ...lchOf(hex) }))
    .filter((x) => x.c >= GRAY);
  // いちばん使われている色（鮮やかなものほど目に入るので、鮮やかさを掛けて数える）
  const lead = [...chroma].sort((a, b) => b.n * b.c - a.n * a.c)[0];
  const out = new Map<string, string>();
  if (!lead) return out;
  const main = lchOf(to.main);
  const accent = lchOf(to.accent);
  for (const x of chroma) {
    const t = gap(x.h, lead.h) <= NEAR || accent.c < GRAY ? main : accent;
    const k = Math.min(1.1, Math.max(0.3, t.c / 0.14));
    out.set(x.hex, hexOf({ l: x.l, c: x.c * k, h: t.h }));
  }
  return out;
}

/** 替えた色を、見本の外枠に付ける変数の並びにする */
export function recolorVars(css: string, map: Map<string, string>): [string, string][] {
  const vars = new Map<string, string>();
  for (const m of css.matchAll(/var\(\s*(--k\d+)\s*,\s*(#[0-9a-f]{6})\s*\)/gi)) {
    const to = map.get((m[2] ?? "").toLowerCase());
    if (to) vars.set(m[1] as string, to);
  }
  return [...vars];
}
