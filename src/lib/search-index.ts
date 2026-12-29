// ビルド時だけ使う：見本ごとの検索用の文字列を作る（pages/search）
import type { Category } from "../schema";
import { type Catalog, itemNumber, type LoadedItem } from "./catalog";
import { facetsOf } from "./facets";
import { normalizeText, visibleText } from "./search";

const MEDIA = { web: "Web ウェブ", print: "紙 印刷" } as const;

const values = (o: Record<string, unknown>): string[] =>
  Object.values(o).flatMap((v) =>
    typeof v === "string" || typeof v === "number"
      ? [String(v)]
      : Array.isArray(v)
        ? v.filter((x) => typeof x === "string" || typeof x === "number").map(String)
        : [],
  );

/** 書体の種類の一般的な呼び名 */
const TYPEFACE: Record<string, readonly string[]> = {
  明朝: ["明朝体", "セリフ", "serif"],
  ゴシック: ["ゴシック体", "サンセリフ", "sans-serif"],
  UDゴシック: ["ゴシック体", "ユニバーサルデザイン", "sans-serif"],
  丸ゴシック: ["丸ゴシック体", "rounded"],
  極太ゴシック: ["ゴシック体", "太字", "デザイン書体"],
  手書き: ["手書き文字", "handwriting"],
  筆文字: ["毛筆", "書道"],
  縦長ゴシック: ["ゴシック体", "幅の狭い書体", "コンデンス", "condensed"],
  アンチック体: ["アンチゴチ", "漫画の書体", "せりふ"],
  立体文字: ["影付き", "白抜き", "デザイン書体"],
  ドット文字: ["ピクセルフォント", "pixel"],
};

/** 見本のコードが実際に使っている、名前で探される仕組み（要素名・CSS の性質） */
const TECH: readonly [RegExp, string][] = [
  [/<details/, "details summary"],
  [/<table/, "table"],
  [/<select/, "select"],
  [/<textarea/, "textarea"],
  [/type="range"/, "range"],
  [/position:\s*sticky/, "sticky"],
  [/scroll-snap/, "scroll-snap"],
  [/animation-timeline/, "animation-timeline"],
  [/clip-path:\s*(?!inset\(50%)/, "clip-path"],
  [/@container/, "container query @container レスポンシブ"],
  [/writing-mode:\s*vertical/, "writing-mode 縦書き 縦組み"],
  [/:has\(/, ":has"],
  [/backdrop-filter/, "backdrop-filter"],
  [/mix-blend-mode/, "mix-blend-mode"],
  [/conic-gradient/, "conic-gradient"],
];
const techOf = (item: LoadedItem): string[] => {
  const code = `${item.html}\n${item.css}`;
  return TECH.filter(([re]) => re.test(code)).map(([, words]) => words);
};

/** 名前と呼び名だけ（| 区切り）。ここに合う見本を先に出す */
export function searchNamesOf(item: LoadedItem): string {
  return [item.name, ...item.aliases, ...(TYPEFACE[String(item.attrs.typeface ?? "")] ?? [])]
    .map(normalizeText)
    .join("|");
}

export function searchTextOf(c: Catalog, item: LoadedItem, cat: Category): string {
  const group = c.groups.find((g) => g.id === cat.group);
  const facets = Object.entries(facetsOf(item, cat))
    .filter(([k]) => k.startsWith("f-"))
    .flatMap(([, v]) => v.split("|"));
  const parts = [
    group?.name ?? "",
    cat.name,
    cat.reading,
    cat.definition,
    ...cat.aliases,
    cat.id,
    itemNumber(c, item),
    item.name,
    ...item.aliases,
    ...(TYPEFACE[String(item.attrs.typeface ?? "")] ?? []),
    ...techOf(item),
    item.id,
    ...(item.media ?? cat.media).map((m) => MEDIA[m]),
    item.trigger ?? "",
    item.use ?? "",
    ...facets,
    ...values(item.params),
    ...values(item.attrs),
    visibleText(item.html),
  ];
  return normalizeText(parts.join(" "));
}
