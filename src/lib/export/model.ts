// 書き出し（要件 §8）の元になる形。お気に入り・プレビューの割り当てから組み立てる。
// ここから定義書・tokens.css・tokens.json・AI 指示文・CSV を作る（すべて同じ値になる）

import { contrast, mixOklab, WCAG } from "../color/wcag";
import { fontFallback } from "../fonts";
import {
  activeSlots,
  type ColorRole,
  DERIVED_MIX,
  type DerivedRole,
  onColor,
  type PickContext,
  resolveColors,
  resolvePick,
  type Template,
} from "../preview";
import { DEFAULT_PICK } from "../share";
import { TOKEN_CATEGORIES, tokenOut } from "./tokenvars";

export interface FontInfo {
  license: string;
  source: string;
  copyright?: string;
  desktopDownload?: string;
  web: string;
  print: string;
  pdfEmbed: string;
  logo: string;
  outline: string;
  goods: string;
  redistribute: string;
}

/** ページに埋め込む見本の情報（書き出しに要る分だけ） */
export interface ExportItem {
  /** 名前と番号（例：波線 08-03-02） */
  no: string;
  category: string;
  hex?: string;
  scheme?: Record<ColorRole, string>;
  family?: string;
  typeface?: string;
  weights?: number[];
  font?: FontInfo;
  params?: Record<string, unknown>;
  css?: string;
  html?: string;
}
export interface ExportData {
  items: Record<string, ExportItem>;
  firstOf: Record<string, string>;
  catNames: Record<string, string>;
  templates: Template[];
}
/** お気に入り全部の一覧（サイトの索引から） */
export interface IndexEntry {
  no: string;
  name: string;
  cat: string;
  href: string;
}

export type AllColorRole = ColorRole | "onMain" | DerivedRole;
export interface ModelColor {
  role: AllColorRole;
  /** CSS 変数名の後ろ（--color-xxx） */
  name: string;
  label: string;
  hex: string;
  /** お気に入りの見本の番号。無いときは既定か自動 */
  no?: string;
  origin: "favorite" | "default" | "auto";
}
export type Verdict = "text" | "large" | "no";
export interface PairCheck {
  fg: AllColorRole;
  bg: AllColorRole;
  label: string;
  ratio: number;
  verdict: Verdict;
}
export interface ModelFont {
  role: "head" | "body";
  label: string;
  family: string;
  stack: string;
  weights: number[];
  no: string;
  font?: FontInfo;
}
export interface ModelToken {
  category: string;
  categoryName: string;
  no: string;
  /** CSS 変数：名前と値 */
  css: [string, string][];
  dtcg: [string, Record<string, unknown>][];
  print: [string, number, string][];
}
export interface ModelPart {
  label: string;
  no: string;
  categoryName: string;
  href?: string;
  /** お気に入りから選んだか、分類の最初の見本（既定）か */
  fromFavorites: boolean;
  css?: string;
  html?: string;
}
export interface ExportModel {
  media: "web" | "print";
  templateName: string;
  date: string;
  shareUrl: string;
  colors: ModelColor[];
  checks: PairCheck[];
  fonts: ModelFont[];
  tokens: ModelToken[];
  parts: ModelPart[];
  refs: (IndexEntry & { id: string })[];
  print?: { width: number; height: number; bleed: number; safe: number };
}

export interface ExportState {
  media: "web" | "print";
  favorites: string[];
  picks: Record<string, string>;
}

const COLOR_META: Record<AllColorRole, { name: string; label: string }> = {
  bg: { name: "bg", label: "背景" },
  ink: { name: "ink", label: "文字" },
  main: { name: "main", label: "メイン" },
  onMain: { name: "on-main", label: "メインの上の文字" },
  accent: { name: "accent", label: "アクセント" },
  soft: { name: "soft", label: "淡い面" },
  line: { name: "line", label: "線" },
  mute: { name: "mute", label: "控えめな文字" },
};
export const colorLabel = (r: AllColorRole) => COLOR_META[r].label;

export function verdictOf(ratio: number): Verdict {
  if (ratio >= WCAG.text) return "text";
  if (ratio >= WCAG.large) return "large";
  return "no";
}
export const VERDICT_LABEL: Record<Verdict, string> = {
  text: "本文に使える",
  large: "大きな文字・線だけ",
  no: "文字に使わない",
};

/** 確かめる組み合わせ（文字の色 × 下の色） */
const PAIRS: [AllColorRole, AllColorRole][] = [
  ["ink", "bg"],
  ["mute", "bg"],
  ["main", "bg"],
  ["accent", "bg"],
  ["onMain", "main"],
  ["ink", "soft"],
];

export function pairChecks(hex: Record<AllColorRole, string>): PairCheck[] {
  return PAIRS.map(([fg, bg]) => {
    const ratio = contrast(hex[fg], hex[bg]);
    return {
      fg,
      bg,
      label: `${colorLabel(bg)}に${colorLabel(fg)}`,
      ratio,
      verdict: verdictOf(ratio),
    };
  });
}

export function buildModel(
  data: ExportData,
  state: ExportState,
  index: Map<string, IndexEntry>,
  opts: { date: string; shareUrl: string },
): ExportModel {
  const t = data.templates.find((x) => x.media === state.media) ?? (data.templates[0] as Template);
  const ctx: PickContext = {
    favorites: state.favorites,
    picks: state.picks,
    categoryOf: (id) => data.items[id]?.category,
    firstOf: (c) => data.firstOf[c],
    hexOf: (id) => data.items[id]?.hex,
    schemeOf: (id) => data.items[id]?.scheme,
    idsOf: (c) => Object.keys(data.items).filter((id) => data.items[id]?.category === c),
  };

  // 色：4色＋自動で補う色
  const base = resolveColors(t, ctx);
  const hex = {
    bg: base.bg.hex,
    ink: base.ink.hex,
    main: base.main.hex,
    accent: base.accent.hex,
    onMain: onColor(base.main.hex),
  } as Record<AllColorRole, string>;
  for (const [k, d] of Object.entries(DERIVED_MIX) as [DerivedRole, (typeof DERIVED_MIX)["soft"]][])
    hex[k] = mixOklab(hex[d.from], d.p, hex.bg);
  const order: AllColorRole[] = ["bg", "ink", "main", "onMain", "accent", "soft", "line", "mute"];
  const colors: ModelColor[] = order.map((role) => {
    const picked = role in base ? base[role as ColorRole] : undefined;
    const no = picked?.id ? data.items[picked.id]?.no : undefined;
    return {
      role,
      ...COLOR_META[role],
      hex: hex[role],
      ...(no ? { no } : {}),
      origin: picked ? (picked.id ? "favorite" : "default") : "auto",
    };
  });

  // 書体
  const fonts: ModelFont[] = [];
  for (const [key, role, label] of [
    ["headFont", "head", "見出し"],
    ["bodyFont", "body", "本文"],
  ] as const) {
    const slot = t.slots.find((s) => s.key === key);
    const id = slot ? resolvePick(t, slot, ctx) : undefined;
    const it = id ? data.items[id] : undefined;
    if (!it?.family) continue;
    fonts.push({
      role,
      label,
      family: it.family,
      stack: `"${it.family}", ${fontFallback(it.typeface ?? "")}`,
      weights: it.weights ?? [],
      no: it.no,
      ...(it.font ? { font: it.font } : {}),
    });
  }

  // 数値：お気に入りの数値の見本を、分類ごとに小さい順で 1, 2, 3…
  const tokens: ModelToken[] = [];
  for (const cat of TOKEN_CATEGORIES) {
    const list = state.favorites
      .map((id) => ({ id, it: data.items[id] }))
      .filter((x) => x.it?.category === cat && x.it.params)
      .map((x) => ({ ...x, out: tokenOut(cat, x.it?.params ?? {}) }))
      .filter((x) => x.out)
      .sort((a, b) => (a.out?.sort ?? 0) - (b.out?.sort ?? 0));
    list.forEach((x, i) => {
      const out = x.out;
      if (!out || !x.it) return;
      const name = `${out.prefix}-${i + 1}`;
      tokens.push({
        category: cat,
        categoryName: data.catNames[cat] ?? cat,
        no: x.it.no,
        css: out.css.map(([suf, v]) => [`--${name}${suf}`, v]),
        dtcg: out.dtcg.map(([suf, v]) => [`${name}${suf}`, v]),
        print: out.print.map(([suf, v, u]) => [`${name}${suf}`, v, u]),
      });
    });
  }

  // 部品：ひな形の枠（組んだページに出ているものだけ、上から順に）
  const parts: ModelPart[] = [];
  for (const s of activeSlots(t, state.picks)) {
    if (s.kind !== "item") continue;
    const id = resolvePick(t, s, ctx);
    const it = id && id !== DEFAULT_PICK ? data.items[id] : undefined;
    if (!id || !it) continue;
    const href = index.get(id)?.href;
    parts.push({
      label: s.label,
      no: it.no,
      categoryName: data.catNames[it.category] ?? it.category,
      ...(href ? { href } : {}),
      fromFavorites: state.favorites.includes(id),
      ...(it.css ? { css: it.css } : {}),
      ...(it.html ? { html: it.html } : {}),
    });
  }

  const refs = state.favorites.flatMap((id) => {
    const e = index.get(id);
    return e ? [{ id, ...e }] : [];
  });

  return {
    media: t.media,
    templateName: t.name,
    date: opts.date,
    shareUrl: opts.shareUrl,
    colors,
    checks: pairChecks(hex),
    fonts,
    tokens,
    parts,
    refs,
    ...(t.media === "print" ? { print: { width: 210, height: 297, bleed: 3, safe: 5 } } : {}),
  };
}
