// テストページ：1枚のページに全部の部品を入れ、選んだ見本をその場で反映して見比べる画面の決まりごと。
// 割り当ては受け渡し URL と同じ形（try:分類 → 見本ID、B は tryb:分類）。分類 ID の「-」は URL の枠名に使えないので抜く
import { DEFAULT_PICK, encodeShare } from "./share";

export const TRY_KEY = "try:v1";
export type Side = "a" | "b";
const TPL: Record<Side, string> = { a: "try", b: "tryb" };
export const slotOf = (cat: string) => cat.replace(/-/g, "");

export interface TryPart {
  /** 分類 ID */
  cat: string;
  label: string;
  /** はじめに入れておく見本 */
  first: string;
  /** 一覧の見本を組む幅（px） */
  w: number;
}
const p = (cat: string, label: string, first: string, w = 320): TryPart => ({
  cat,
  label,
  first,
  w,
});
const WIDE = 1024;
/** 替えられる部品。並びは、選ぶ欄に出す順 */
export const TRY_GROUPS: { name: string; parts: TryPart[] }[] = [
  {
    name: "部品",
    parts: [
      p("button", "ボタン", "bt30", 260),
      p("card", "カード", "cd07"),
      p("tag", "タグ・バッジ", "tg06"),
      p("input", "入力欄", "in01"),
      p("choice", "チェック・選択", "chc04"),
      p("table", "表", "tb02"),
      p("calendar", "カレンダー", "cl01"),
      p("accordion", "開閉", "ac01"),
    ],
  },
  {
    name: "移動",
    parts: [
      p("header", "ヘッダー", "hd01", WIDE),
      p("breadcrumb", "パンくず", "bc01"),
      p("tabs", "タブ", "tab01"),
      p("menu", "メニュー", "mn05"),
      p("sidebar", "サイドバー", "sb01"),
      p("stepper", "進行ステップ", "st03"),
      p("pagination", "ページ送り", "pg01"),
      p("footer", "フッター", "ft03", WIDE),
    ],
  },
  {
    name: "見出し・飾り",
    parts: [p("heading", "見出し", "hg05", 360), p("divider", "区切り", "dv02", 360)],
  },
  {
    name: "区画",
    parts: [
      p("hero", "ヒーロー", "hr01", WIDE),
      p("feature", "特長", "fe13", WIDE),
      p("gallery", "写真の並べ方", "gl11", WIDE),
      p("price-section", "料金", "prs12", WIDE),
      p("stats", "数字", "nu03", WIDE),
      p("timeline", "年表・流れ", "tl18", WIDE),
      p("testimonial", "お客さまの声", "vo01", WIDE),
      p("team", "人の紹介", "tm01", WIDE),
      p("news", "お知らせの並び", "nw02", WIDE),
      p("logos", "ロゴの並び", "lgs01", WIDE),
      p("access", "アクセス", "acs09", WIDE),
      p("cta", "誘導の帯", "ca13", WIDE),
    ],
  },
  {
    name: "知らせ・状態",
    parts: [
      p("modal", "モーダル", "mo01"),
      p("toast", "トースト", "to03"),
      p("tooltip", "ツールチップ", "tt01"),
      p("balloon", "吹き出し", "bl01"),
      p("empty", "空の状態", "em01"),
      p("skeleton", "仮の形", "sk01"),
      p("loading", "読み込み中", "ld01"),
    ],
  },
];
export const TRY_PARTS = TRY_GROUPS.flatMap((g) => g.parts);
export const TRY_CATEGORIES = TRY_PARTS.map((x) => x.cat);
/** 部品のほかに決められるもの */
export const TRY_LOOKS = ["scheme", "own", "headFont", "bodyFont"] as const;
export const TRY_SCHEME = "pal06";

/** 分類（または look）→ 見本ID */
export type TryPicks = Record<string, string>;
export const firstPicks = (): TryPicks => ({
  scheme: TRY_SCHEME,
  ...Object.fromEntries(TRY_PARTS.map((x) => [x.cat, x.first])),
});
const KEYS = [...TRY_CATEGORIES, ...TRY_LOOKS];

/** URL の # から後ろ。はじめから変えていないものは入れない */
export function tryHash(sides: Partial<Record<Side, TryPicks>>): string {
  const base = firstPicks();
  const picks: Record<string, string> = {};
  for (const s of ["a", "b"] as const) {
    const mine = sides[s];
    if (!mine) continue;
    for (const k of KEYS)
      if (mine[k] !== base[k]) picks[`${TPL[s]}:${slotOf(k)}`] = mine[k] || DEFAULT_PICK;
    // B があることは、B だけが違うものが無くても伝わるようにする
    if (s === "b") picks[`${TPL.b}:on`] = "on";
  }
  return encodeShare({ favorites: [], picks }, DEFAULT_PICK);
}
/** 空の値と、色の組とぶつかる自分の色を片づける */
export function mix(base: TryPicks, add: TryPicks): TryPicks {
  const out = { ...base, ...add };
  if (add.scheme && !add.own) delete out.own;
  for (const k of KEYS) if (!out[k]) delete out[k];
  return out;
}
/** 受け取った割り当てを読む。空にしたもの（既定）は、キーを外す */
export function readTry(picks: Record<string, string>, from = firstPicks()) {
  const side = (s: Side): TryPicks => {
    const out = { ...from };
    for (const k of KEYS) {
      const v = picks[`${TPL[s]}:${slotOf(k)}`];
      if (v === DEFAULT_PICK) delete out[k];
      else if (v) out[k] = v;
    }
    const own = picks[`${TPL[s]}:own`];
    if (picks[`${TPL[s]}:scheme`] && !own) delete out.own;
    return out;
  };
  return { a: side("a"), ...(picks[`${TPL.b}:on`] ? { b: side("b") } : {}) };
}
/** 見本のページ・お気に入りから、その見本を入れて開くリンク。使えないものだけなら空 */
export function tryLink(list: { id: string; cat: string }[]): string {
  const picks: Record<string, string> = {};
  for (const { id, cat } of list) {
    const k = cat === "font" ? "headFont" : KEYS.includes(cat) ? cat : "";
    if (k) picks[`try:${slotOf(k)}`] ??= id;
  }
  return Object.keys(picks).length
    ? `try/?add${encodeShare({ favorites: [], picks }, DEFAULT_PICK)}`
    : "";
}
/** 2つの組で違うもの */
export const differ = (a: TryPicks, b: TryPicks) =>
  KEYS.filter((k) => (a[k] || "") !== (b[k] || ""));
