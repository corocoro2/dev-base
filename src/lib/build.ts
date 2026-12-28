// 組み立てる：お客さんが自分で1枚のページを組む画面の決まりごと。
// 割り当ての形はプレビューと同じ（web-top:枠 → 見本ID）。そのまま送れて、プレビュー・書き出しにもつながる
import { type Answers, eachOf } from "./hearing";
import { blocksKey, blocksOf, EMPTY_BLOCKS, TEMPLATES, type Template } from "./preview";

export const BUILD_KEY = "build:v1";
/** 店の名前・書き換えた言葉・写真。端末の中だけに置き、URL には入れない */
export const WORDS_KEY = "build-words:v1";
/** 取っておける案の数 */
export const PLANS_MAX = 3;

export interface Piece {
  id: string;
  no: string;
  name: string;
  css: string;
  html: string;
  loop?: boolean;
  /** 動く見本のきっかけ（ホバー・画面切替など） */
  trigger?: string;
  /** 値だけの見本：ページの要素に当てる CSS の宣言 */
  token?: string;
  /** 縦長の名刺 */
  tall?: boolean;
}

export const WEB = TEMPLATES.find((t) => t.media === "web") as Template;
export const key = (slot: string) => `${WEB.id}:${slot}`;

/** 選べる区画：1つの見本でできているものだけ（題と導入文・仕事の紹介は文章が固定なので出さない） */
export const PARTS = (WEB.blocks ?? [])
  .filter((b) => b.slots.length === 1 && b.slots[0] === b.key)
  .map((b) => ({
    key: b.key,
    label: b.label,
    category: WEB.slots.find((s) => s.key === b.key)?.categories[0] ?? b.key,
  }));
export const HEADER = { key: "header", label: "ヘッダー", category: "header" };
export const FOOTER = { key: "footer", label: "フッター", category: "footer" };
export const partOf = (k: string) => [HEADER, ...PARTS, FOOTER].find((p) => p.key === k);
export const BUILD_CATEGORIES = [HEADER, ...PARTS, FOOTER].map((p) => p.category);

/** 今ならんでいる区画のキー（上から順。ヘッダーとフッターは別） */
export function sections(picks: Record<string, string>): string[] {
  const ok = new Set(PARTS.map((p) => p.key));
  return blocksOf(WEB, picks)
    .map((b) => b.key)
    .filter((k) => ok.has(k));
}
export function withSections(picks: Record<string, string>, keys: string[]) {
  return { ...picks, [blocksKey(WEB)]: keys.join("-") || EMPTY_BLOCKS };
}

/** 区画を足す：ヒーローはいちばん上、ほかはページの締め（誘導の帯）の前 */
export function addSection(keys: string[], k: string): string[] {
  if (keys.includes(k)) return keys;
  if (k === "hero") return [k, ...keys];
  const end = keys.at(-1) === "cta" ? keys.length - 1 : keys.length;
  return [...keys.slice(0, end), k, ...keys.slice(end)];
}
export function moveSection(keys: string[], k: string, d: 1 | -1): string[] {
  const i = keys.indexOf(k);
  const j = i + d;
  if (i < 0 || j < 0 || j >= keys.length) return keys;
  const out = [...keys];
  [out[i], out[j]] = [out[j] as string, out[i] as string];
  return out;
}

/** 出てくるときの動き。値は受け渡し URL にも入るので変えない */
export const MOTIONS = [
  { id: "none", label: "動かさない" },
  { id: "fade", label: "うすい所から" },
  { id: "up", label: "下から" },
  { id: "side", label: "左右から" },
  { id: "zoom", label: "小さい所から" },
  { id: "wipe", label: "上から幕をあける" },
  { id: "drop", label: "落ちてはずむ" },
] as const;
export type MotionId = (typeof MOTIONS)[number]["id"];
export const SPEEDS = [
  { id: "s4", label: "0.4秒", ms: 400 },
  { id: "s8", label: "0.8秒", ms: 800 },
  { id: "s14", label: "1.4秒", ms: 1400 },
] as const;
export const motionOf = (picks: Record<string, string>): MotionId =>
  MOTIONS.find((m) => m.id === picks[key("motion")])?.id ?? "none";
export const speedOf = (picks: Record<string, string>) =>
  SPEEDS.find((s) => s.id === picks[key("speed")]) ?? SPEEDS[1];

/** ヒアリングで選んだ「載せるページ」を、トップページの区画にする */
const FROM_PAGES: [string, string][] = [
  ["service", "feature"],
  ["works", "gallery"],
  ["price", "price"],
  ["about", "team"],
  ["news", "news"],
  ["access", "access"],
  ["contact", "cta"],
];
export function sectionsFromHearing(answers: Answers): string[] | null {
  const a = answers.pages;
  if (a?.s !== "d") return null;
  const each = eachOf(a);
  const on = FROM_PAGES.filter(([p]) => each[p] === "y").map(([, k]) => k);
  return on.length ? ["hero", ...on] : null;
}
