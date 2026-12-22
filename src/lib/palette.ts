// 1色から配色案をつくる。色相の関係（同じ・近い・反対…）という客観的な決め方だけを使う。
// ブラウザでも動かすので、色ライブラリは使わない
import { fitContrast, hexOf, type Lch, lchOf } from "./color/lite";
import { contrast, mixOklab, WCAG } from "./color/wcag";
import { DRESS_ROLES } from "./dress-pack";
import { onColor } from "./preview";

/** 1つの案に並べる役割（7色） */
export const PALETTE_ROLES = [
  { key: "main", label: "メイン" },
  { key: "deep", label: "濃いメイン" },
  { key: "tint", label: "うすいメイン" },
  { key: "sub", label: "補助色" },
  { key: "accent", label: "差し色" },
  { key: "base", label: "地" },
  { key: "ink", label: "文字" },
] as const;
export type PaletteRole = (typeof PALETTE_ROLES)[number]["key"];

export interface Relation {
  id: string;
  label: string;
  /** どう決めたか（色相の角度など、客観的な説明） */
  rule: string;
}

/** 案の並び（番号は URL の着せ替え ID にも使うので、順番を変えない） */
export const RELATIONS: Relation[] = [
  { id: "mono", label: "同じ色相", rule: "すべて同じ色相。明るさと鮮やかさだけを変える" },
  { id: "near", label: "近い色相", rule: "補助色は +30°、差し色は −30°" },
  { id: "comp", label: "反対の色相", rule: "差し色は 180°（補色）。補助色は同じ色相の灰み" },
  { id: "split", label: "反対の両隣", rule: "補助色は +150°、差し色は +210°" },
  { id: "triad", label: "三等分", rule: "補助色は +120°、差し色は +240°" },
  { id: "gray", label: "灰色を軸に", rule: "補助色は灰色、差し色だけ 180°" },
];

export interface Proposal {
  relation: Relation;
  colors: Record<PaletteRole, string>;
  /** 文字に使えるか等の点検（比はそのまま。丸めは表示側） */
  checks: { label: string; ratio: number; need: number }[];
}

const HEX = /^#[0-9a-f]{6}$/;

/** "#abc" "abc" "#AABBCC" などを "#aabbcc" に。読めなければ null */
export function toHex6(input: string): string | null {
  const s = input.trim().toLowerCase().replace(/^#?/, "#");
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${[...s.slice(1)].map((x) => x + x).join("")}`;
  return HEX.test(s) ? s : null;
}

/** ほぼ灰色（色相に意味がない）か */
export function isNeutral(hex: string): boolean {
  return lchOf(hex).c < 0.03;
}

const at = (h: number) => (h + 360) % 360;
const col = (l: number, c: number, h: number) => hexOf({ l, c, h: at(h) });

function hueOf(rel: string, base: Lch): { sub: Lch; accent: Lch } {
  const { l, c, h } = base;
  const c2 = Math.max(c, 0.08);
  const mid = Math.min(Math.max(l, 0.45), 0.7);
  switch (rel) {
    case "mono":
      return {
        sub: { l: l > 0.6 ? l - 0.25 : l + 0.2, c: c2 * 0.5, h },
        accent: { l: l > 0.6 ? 0.4 : Math.min(l + 0.1, 0.62), c: c2 * 1.2, h },
      };
    case "near":
      return { sub: { l: mid, c: c2 * 0.8, h: h + 30 }, accent: { l: 0.72, c: c2, h: h - 30 } };
    case "comp":
      return { sub: { l: mid, c: c2 * 0.3, h }, accent: { l: 0.7, c: c2, h: h + 180 } };
    case "split":
      return { sub: { l: mid, c: c2 * 0.7, h: h + 150 }, accent: { l: 0.72, c: c2, h: h + 210 } };
    case "triad":
      return { sub: { l: mid, c: c2 * 0.7, h: h + 120 }, accent: { l: 0.72, c: c2, h: h + 240 } };
    default:
      return { sub: { l: 0.55, c: 0.008, h }, accent: { l: 0.72, c: c2, h: h + 180 } };
  }
}

/** 選んだ色（メイン）から、色相の関係ごとの案を作る */
export function proposals(input: string): Proposal[] {
  const main = toHex6(input);
  if (!main) return [];
  const base = lchOf(main);
  // 灰色を選んだときは色相に意味がないので、補助色・差し色の色相は青の側（250°）に置く
  const b: Lch = base.c < 0.03 ? { ...base, h: 250 } : base;
  const tone = Math.min(base.c, 0.02);
  return RELATIONS.map((relation) => {
    const { sub, accent } = hueOf(relation.id, b);
    const colors: Record<PaletteRole, string> = {
      main,
      deep: col(Math.max(base.l - 0.2, 0.22), base.c * 0.9, b.h),
      tint: col(0.95, Math.min(base.c * 0.3, 0.035), b.h),
      sub: col(sub.l, sub.c, sub.h),
      // 差し色は部品（ボタン・印）に使うので、地の上で 3：1 を満たすまで明度を下げる
      accent: fitContrast(col(accent.l, accent.c, accent.h), col(0.985, tone * 0.3, b.h), WCAG.ui),
      base: col(0.985, tone * 0.3, b.h),
      ink: col(0.27, tone, b.h),
    };
    return { relation, colors, checks: checksOf(colors) };
  });
}

export function checksOf(c: Record<PaletteRole, string>): Proposal["checks"] {
  return [
    { label: "地の上の文字", ratio: contrast(c.ink, c.base), need: WCAG.text },
    { label: "地の上のメイン（文字）", ratio: contrast(c.main, c.base), need: WCAG.text },
    { label: "メインの上の文字", ratio: contrast(onColor(c.main), c.main), need: WCAG.text },
    { label: "地の上の差し色（部品）", ratio: contrast(c.accent, c.base), need: WCAG.ui },
    { label: "うすいメインの上の文字", ratio: contrast(c.ink, c.tint), need: WCAG.text },
  ];
}

/** 文字の濃さを決めるときの台の色。明るい側は実際の台（tokens.css の --site-stage）より少し暗く取り、余裕を持たせる */
const STAGE = { light: "#f2ece4", dark: "#17181b" } as const;

function scheme(bg: string, ink: string, mainIn: string, stage: string): Record<string, string> {
  const soft = mixOklab(mainIn, 0.16, bg);
  const readable = (x: string) =>
    [bg, soft, stage].reduce((v, on) => fitContrast(v, on, WCAG.text), x);
  const main = readable(mainIn);
  return {
    main,
    "on-main": onColor(main),
    deep: mixOklab(main, 0.65, "#000000"),
    soft,
    surface: bg,
    ink,
    mute: readable(mixOklab(ink, 0.75, bg)),
    line: mixOklab(ink, 0.3, bg),
  };
}

/** 案を見本の着せ替え（--dc-* の light-dark）にする。暗い表示は同じ色相で作る */
export function paletteDress(p: Proposal): Record<string, string> {
  const h = lchOf(p.colors.main).h;
  const t = Math.min(lchOf(p.colors.main).c, 0.02);
  const l = scheme(p.colors.base, p.colors.ink, p.colors.main, STAGE.light);
  const d = scheme(col(0.27, t * 0.6, h), col(0.93, t * 0.4, h), p.colors.main, STAGE.dark);
  return Object.fromEntries(DRESS_ROLES.map((k) => [`--dc-${k}`, `light-dark(${l[k]}, ${d[k]})`]));
}

/** 着せ替え ID（URL の d= にも入る）。色は個人情報ではないので、そのまま入れる */
export const paletteId = (hex: string, n: number) => `pl-${hex.slice(1)}-${n}`;

/** 着せ替え ID から案を戻す。形が違えば null */
export function proposalFromId(id: string): Proposal | null {
  const m = /^pl-([0-9a-f]{6})-(\d)$/.exec(id);
  if (!m) return null;
  return proposals(`#${m[1]}`)[Number(m[2])] ?? null;
}

/** 案を CSS 変数として書き出す（コピー用） */
export function paletteCss(p: Proposal): string {
  const lines = PALETTE_ROLES.map(
    (r) => `  --brand-${r.key}: ${p.colors[r.key]}; /* ${r.label} */`,
  );
  return `/* 配色案：${p.relation.label}（${p.relation.rule}） */\n:root {\n${lines.join("\n")}\n}\n`;
}
