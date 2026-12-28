// 選んだ見本を、組み立てる画面へ持っていくリンク。
// ?add を付けると、いま組んでいるもの（無ければはじめのページ）に、その見本を当てて開く
import { BUILD_CATEGORIES, FOOTER, HEADER, key, PARTS } from "./build";
import { BACK_CATEGORY, BACK_MAX, KINDS, pkey } from "./paper-build";
import { DEFAULT_PICK, encodeShare } from "./share";
import { tryLink } from "./try";

export interface Chosen {
  id: string;
  /** 分類 ID */
  cat: string;
  /** 単色の見本の色 */
  hex?: string;
}
const share = (path: string, picks: Record<string, string>) =>
  `${path}?add${encodeShare({ favorites: [], picks }, DEFAULT_PICK)}`;

/** ホームページに使えるもの。同じ区画に2つあれば、先に来たものを使う */
export function webPicks(list: Chosen[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { id, cat } of list) {
    const slot =
      cat === "scheme"
        ? "scheme"
        : cat === "font"
          ? "headFont"
          : BUILD_CATEGORIES.includes(cat)
            ? [HEADER, ...PARTS, FOOTER].find((p) => p.category === cat)?.key
            : undefined;
    if (slot) out[key(slot)] ??= id;
  }
  return out;
}
/** 紙に使えるもの。おもては1枚、うら面の情報は載るだけ */
export function paperPicks(list: Chosen[]): Record<string, string> {
  const sheet = list.find((x) => KINDS.some((k) => k.id === x.cat));
  const back = list.filter((x) => x.cat === BACK_CATEGORY).map((x) => x.id);
  return {
    ...(sheet ? { [pkey("kind")]: sheet.cat, [pkey("sheet")]: sheet.id } : {}),
    ...(back.length ? { [pkey("back")]: back.slice(0, BACK_MAX).join("-") } : {}),
  };
}
export function buildLinks(list: Chosen[]): { web: string; paper: string; try: string } {
  const web = webPicks(list);
  const paper = paperPicks(list);
  return {
    web: Object.keys(web).length ? share("build/", web) : "",
    paper: Object.keys(paper).length ? share("build/paper/", paper) : "",
    try: tryLink(list),
  };
}
