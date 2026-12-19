// プレビュー（要件 §7）：お気に入りをひな形の枠に当てはめる決まりごと。
// ブラウザ側（src/scripts/preview.ts）とテストから読む。カタログ本体は取り込まない

import { contrast, luminance } from "./color/wcag";
import { DEFAULT_PICK } from "./share";

export type SlotKind = "color" | "font" | "item";
export interface Slot {
  key: string;
  label: string;
  kind: SlotKind;
  /** 候補になる分類 */
  categories: string[];
}
export interface Template {
  id: string;
  media: "web" | "print";
  name: string;
  slots: Slot[];
}

const COLOR_SLOTS: Slot[] = [
  { key: "bg", label: "背景", kind: "color", categories: ["color"] },
  { key: "ink", label: "文字", kind: "color", categories: ["color"] },
  { key: "main", label: "メイン", kind: "color", categories: ["color"] },
  { key: "accent", label: "アクセント", kind: "color", categories: ["color"] },
];
const FONT_SLOTS: Slot[] = [
  { key: "headFont", label: "見出しの書体", kind: "font", categories: ["font"] },
  { key: "bodyFont", label: "本文の書体", kind: "font", categories: ["font"] },
];

export const TEMPLATES: Template[] = [
  {
    id: "web-top",
    media: "web",
    name: "Web トップ",
    slots: [
      ...COLOR_SLOTS,
      ...FONT_SLOTS,
      { key: "header", label: "ヘッダー", kind: "item", categories: ["header"] },
      { key: "button", label: "ボタン", kind: "item", categories: ["button"] },
      { key: "heading", label: "見出し組み", kind: "item", categories: ["heading"] },
      { key: "card", label: "カード", kind: "item", categories: ["card"] },
      { key: "feature", label: "特長", kind: "item", categories: ["feature"] },
      { key: "stats", label: "数字", kind: "item", categories: ["stats"] },
      { key: "testimonial", label: "お客さまの声", kind: "item", categories: ["testimonial"] },
      { key: "cta", label: "誘導の帯", kind: "item", categories: ["cta"] },
      { key: "footer", label: "フッター", kind: "item", categories: ["footer"] },
    ],
  },
  {
    id: "a4-notice",
    media: "print",
    name: "A4 縦・告知",
    slots: [
      ...COLOR_SLOTS,
      ...FONT_SLOTS,
      { key: "heading", label: "見出し組み", kind: "item", categories: ["heading"] },
      { key: "photo", label: "写真の切り抜き", kind: "item", categories: ["photo-crop"] },
      { key: "divider", label: "区切り装飾", kind: "item", categories: ["divider"] },
      { key: "info", label: "情報ブロック", kind: "item", categories: ["info-block"] },
    ],
  },
];

/** 枠ごとの候補：お気に入りのうち枠の分類に入るもの。無いときは分類の最初の見本を「既定」として使う */
export interface Candidates {
  ids: string[];
  fromFavorites: boolean;
}
export function candidatesFor(
  slot: Slot,
  favorites: string[],
  categoryOf: (id: string) => string | undefined,
  firstOf: (category: string) => string | undefined,
): Candidates {
  const ids = favorites.filter((id) => slot.categories.includes(categoryOf(id) ?? ""));
  if (ids.length > 0) return { ids, fromFavorites: true };
  const fallback = slot.categories.map(firstOf).filter((x): x is string => !!x);
  return { ids: fallback.slice(0, 1), fromFavorites: false };
}

/** 色の枠の既定値（お気に入りに色が無いとき）。v0.1 の初期の色セット（要件 §8.2） */
export const DEFAULT_COLORS = {
  bg: "#f2ece4",
  ink: "#22252b",
  main: "#1f3a5f",
  accent: "#8c6f5a",
} as const;
export type ColorRole = keyof typeof DEFAULT_COLORS;

/** 色の枠の初期の割り当て：お気に入りの色を明るい順に並べ、背景＝いちばん明るい、文字＝いちばん暗い… */
/** 色の枠で「お気に入りを使わず既定の色にする」ことを表す候補（share.ts で定義） */
export { DEFAULT_PICK } from "./share";

/**
 * 色の枠の初期値。hexes は暗い→明るいの順。お気に入りを役割に当て、
 * 背景との対比が足りない役割は既定の色にする（-1）。
 * 文字 4.5・メイン 3・アクセント 3（WCAG 2.2 の本文／大きな文字・UI）
 */
export function initialColorIndexes(hexes: string[]): Record<ColorRole, number> {
  const out: Record<ColorRole, number> = { bg: -1, ink: -1, main: -1, accent: -1 };
  const n = hexes.length;
  if (n === 0) return out;
  const darkest = hexes[0] as string;
  const lightest = hexes[n - 1] as string;
  // 背景：いちばん明るい色。既定の文字色か、いちばん暗い色のどちらかで読めること
  if (
    Math.max(contrast(lightest, DEFAULT_COLORS.ink), n > 1 ? contrast(lightest, darkest) : 0) >= 4.5
  )
    out.bg = n - 1;
  const bg = out.bg >= 0 ? lightest : DEFAULT_COLORS.bg;
  const used = new Set<number>(out.bg >= 0 ? [out.bg] : []);
  const take = (need: number): number => {
    for (let i = 0; i < n; i++)
      if (!used.has(i) && contrast(hexes[i] as string, bg) >= need) {
        used.add(i);
        return i;
      }
    return -1;
  };
  if (!used.has(0) && contrast(darkest, bg) >= 4.5) {
    out.ink = 0;
    used.add(0);
  }
  out.main = take(3);
  out.accent = take(3);
  return out;
}

/** メインの上に載せる文字色：白と黒のうちコントラストが高いほう（自動で補う色） */
export function onColor(hex: string): string {
  return contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";
}

export interface ColorCheck {
  label: string;
  ratio: number;
  need: number;
}
/** プレビューで確かめる組み合わせ（WCAG 2.2：本文 4.5、大きな文字・UI 3） */
export function colorChecks(c: Record<ColorRole, string>): ColorCheck[] {
  return [
    { label: "背景に文字", ratio: contrast(c.ink, c.bg), need: 4.5 },
    { label: "背景にメイン（文字）", ratio: contrast(c.main, c.bg), need: 4.5 },
    { label: "メインに白黒の文字", ratio: contrast(onColor(c.main), c.main), need: 4.5 },
    { label: "背景にアクセント（大きな文字・線）", ratio: contrast(c.accent, c.bg), need: 3 },
  ];
}

/** 自動で補う色：どの色を背景に何割混ぜるか（oklab）。プレビューと書き出しで同じにする */
export type DerivedRole = "soft" | "line" | "mute";
export const DERIVED_MIX: Record<DerivedRole, { from: ColorRole; p: number }> = {
  soft: { from: "accent", p: 0.22 },
  line: { from: "ink", p: 0.25 },
  mute: { from: "ink", p: 0.75 },
};

/** 枠の割り当てを決めるのに要るもの（プレビューと書き出しで同じ答えにする） */
export interface PickContext {
  favorites: string[];
  /** 端末に保存した割り当て（キーは「ひな形ID:枠」） */
  picks: Record<string, string>;
  categoryOf: (id: string) => string | undefined;
  firstOf: (category: string) => string | undefined;
  hexOf: (id: string) => string | undefined;
}

export const pickKey = (t: Template, s: Slot) => `${t.id}:${s.key}`;

/** 枠の候補。色は暗い→明るいの順で、最後に「既定」を足す（お気に入りに色が無いときは候補なし） */
export function slotCandidates(slot: Slot, ctx: PickContext): Candidates {
  const c = candidatesFor(slot, ctx.favorites, ctx.categoryOf, ctx.firstOf);
  if (slot.kind !== "color") return c;
  if (!c.fromFavorites) return { ids: [], fromFavorites: false };
  const ids = [...c.ids].sort(
    (a, b) => luminance(ctx.hexOf(a) ?? "") - luminance(ctx.hexOf(b) ?? ""),
  );
  return { ids: [...ids, DEFAULT_PICK], fromFavorites: true };
}

/** 枠に当てる見本ID。色で既定のときは DEFAULT_PICK、候補が無いときは undefined */
export function resolvePick(t: Template, slot: Slot, ctx: PickContext): string | undefined {
  const { ids } = slotCandidates(slot, ctx);
  const p = ctx.picks[pickKey(t, slot)];
  if (p && ids.includes(p)) return p;
  if (slot.kind === "color") {
    const favIds = ids.filter((i) => i !== DEFAULT_PICK);
    const at = initialColorIndexes(favIds.map((i) => ctx.hexOf(i) ?? ""))[slot.key as ColorRole];
    return at >= 0 ? favIds[at] : ids.length ? DEFAULT_PICK : undefined;
  }
  // 見出しと本文の書体は、お気に入りが2つ以上あれば別のものを初期値にする
  if (slot.key === "bodyFont" && ids.length > 1) return ids[1];
  return ids[0];
}

export interface ResolvedColor {
  hex: string;
  /** お気に入りの見本ID（既定の色のときは無い） */
  id?: string;
}
/** ひな形の4色を決める */
export function resolveColors(t: Template, ctx: PickContext): Record<ColorRole, ResolvedColor> {
  const out = {} as Record<ColorRole, ResolvedColor>;
  for (const role of Object.keys(DEFAULT_COLORS) as ColorRole[]) {
    const slot = t.slots.find((s) => s.key === role);
    const id = slot ? resolvePick(t, slot, ctx) : undefined;
    const hex = id && id !== DEFAULT_PICK ? ctx.hexOf(id) : undefined;
    out[role] = hex && id ? { hex, id } : { hex: DEFAULT_COLORS[role] };
  }
  return out;
}

/** 仮の文章（固定）。見比べたときの違いが要素の違いだけになるようにする */
export const COPY = {
  title: "暮らしを整える、小さな道具",
  lead: "毎日の家事を少しだけ楽にする道具を、職人と一緒に作っています。",
  section: "私たちの仕事",
  cards: ["素材を選ぶ", "形を決める", "長く使う"],
  body: "手に取ったときの重さ、置いたときの佇まいまで考えて作ります。",
  eventTitle: "冬の手しごと市",
  eventLead: "職人30組が集まる、年に一度の手しごとの市です。",
} as const;
