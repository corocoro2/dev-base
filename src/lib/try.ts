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
/** 見せる場面。場面ごとに1枚のページを持つ */
export const TRY_SCENES = [
  { id: "home", label: "ホームページ" },
  { id: "screen", label: "画面" },
  { id: "paper", label: "紙" },
  { id: "motion", label: "動き" },
] as const;
export type SceneId = (typeof TRY_SCENES)[number]["id"];

/** 替えられる部品。並びは、選ぶ欄に出す順 */
export const TRY_GROUPS: { name: string; scene: SceneId; parts: TryPart[] }[] = [
  {
    name: "部品",
    scene: "home",
    parts: [
      p("button", "ボタン", "bt30", 260),
      p("card", "カード", "cd07"),
      p("tag", "タグ・バッジ", "tg06"),
      p("input", "入力欄", "in01"),
      p("choice", "チェック・選択", "chc04"),
      p("table", "表", "tb02"),
      p("calendar", "カレンダー", "cl01"),
      p("accordion", "開閉", "ac01"),
      p("ticket", "チケット", "tk31"),
      p("state", "部品の状態", "sg10"),
      p("chart", "グラフ", "gp01"),
    ],
  },
  {
    name: "移動",
    scene: "home",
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
    scene: "home",
    parts: [
      p("heading", "見出し", "hg05", 360),
      p("divider", "区切り", "dv02", 360),
      p("icon", "アイコン", "ic01"),
      p("spot", "小さな絵", "so47", 170),
      p("illust", "動く挿絵", "il24", 420),
      p("photo-crop", "写真の切り抜き", "pc20", 240),
      p("frame", "飾り枠", "fr24"),
      p("pattern", "背景模様", "pt36"),
      p("lettering", "文字の加工", "lt23"),
      p("typeset", "文字の組み方", "jk22", 360),
    ],
  },
  {
    name: "形・数値",
    scene: "home",
    parts: [
      p("radius", "角丸", "r04", 200),
      p("shadow", "影", "sh03", 200),
      p("border", "線", "bd01", 200),
      p("spacing", "余白", "sp05", 260),
      p("type-scale", "文字サイズと行間", "ts03"),
      p("gradient", "グラデーション", "gr01", 200),
      p("chart-colors", "グラフ配色", "cc01", 260),
    ],
  },
  {
    name: "区画",
    scene: "home",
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
    scene: "home",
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
  {
    name: "ページ1枚",
    scene: "screen",
    parts: [
      p("page-top", "トップ", "tp26", 430),
      p("page-list", "一覧", "ls27", 430),
      p("page-detail", "詳細", "dt25", 430),
      p("page-form", "フォーム", "fm25", 430),
      p("page-login", "ログイン", "lgn24", 430),
      p("page-pricing", "料金表", "pr25", 430),
      p("page-faq", "FAQ", "fq25", 430),
      p("page-admin", "管理画面", "ad25", 430),
      p("layout", "レイアウト", "lo20", 430),
      p("error-page", "エラー画面", "er22", 320),
    ],
  },
  {
    name: "紙もの",
    scene: "paper",
    parts: [
      p("flyer", "チラシ", "fl24", 430),
      p("menu-card", "お品書き", "mc22", 430),
      p("name-card", "名刺", "nc27", 360),
      p("postcard", "はがき・封筒", "hk23", 360),
      p("leaflet", "折りパンフレット", "lf21", 460),
      p("shop-sign", "店頭の掲示", "pp26", 360),
      p("info-block", "情報ブロック", "ib31", 300),
      p("print-layout", "紙面レイアウト", "pl22", 430),
      p("paper-size", "用紙サイズ", "ps04", 430),
    ],
  },
  {
    name: "動き",
    scene: "motion",
    parts: [
      p("hover", "ホバー", "hv33", 260),
      p("click", "クリック", "ck33", 260),
      p("appear", "出現", "ap30", 280),
      p("text-motion", "文字の動き", "tx28", 280),
      p("attention", "注意を引く", "at24", 280),
      p("transition", "画面切替", "tr26", 280),
      p("scroll", "スクロール連動", "sc27", 280),
    ],
  },
];
export const TRY_PARTS = TRY_GROUPS.flatMap((g) => g.parts);
export const TRY_CATEGORIES = TRY_PARTS.map((x) => x.cat);
/** その部品が入っている場面 */
export const sceneOf = (cat: string): SceneId =>
  TRY_GROUPS.find((g) => g.parts.some((x) => x.cat === cat))?.scene ?? "home";
export const partsIn = (scene: SceneId) =>
  TRY_GROUPS.filter((g) => g.scene === scene).flatMap((g) => g.parts);
/** 値だけの見本（角丸・影など）。ページの要素に CSS として当てる */
export const TOKENS = new Set([
  "radius",
  "shadow",
  "border",
  "spacing",
  "type-scale",
  "gradient",
  "chart-colors",
]);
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
export function tryHash(sides: Partial<Record<Side, TryPicks>>, scene?: SceneId): string {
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
  if (scene) picks[`${TPL.a}:scene`] = scene;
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
export function tryLink(list: { id: string; cat: string; hex?: string }[]): string {
  const picks: Record<string, string> = {};
  for (const { id, cat, hex } of list) {
    if (cat === "color") {
      if (hex) picks["try:own"] ??= hex.slice(1).toLowerCase();
      continue;
    }
    const k = { font: "headFont", "dark-mode": "scheme" }[cat] ?? (KEYS.includes(cat) ? cat : "");
    if (k) picks[`try:${slotOf(k)}`] ??= id;
  }
  return Object.keys(picks).length
    ? `try/?add${encodeShare({ favorites: [], picks }, DEFAULT_PICK)}`
    : "";
}
/** 2つの組で違うもの */
export const differ = (a: TryPicks, b: TryPicks) =>
  KEYS.filter((k) => (a[k] || "") !== (b[k] || ""));
