// 紙の見本の仕上がり寸法（mm）。見本の CSS に書いた縦横比（実物の mm）から読む
import type { LoadedItem } from "./catalog";

export interface Size {
  w: number;
  h: number;
}
/** A4 の縦で組んだ分類 */
const A4 = new Set(["flyer", "menu-card", "print-layout"]);
/** 縦横比を実物の mm で書いている分類 */
const RATIO = new Set(["postcard", "leaflet", "shop-sign"]);
/** 立て看板やのぼりは縦横比を cm で書いているので、この値より小さい数字は mm とみなさない */
const LEAST_MM = 80;

export function realSize(item: LoadedItem): Size | undefined {
  if (A4.has(item.category)) return { w: 210, h: 297 };
  if (item.category === "name-card") {
    const tall = /class="c [pv]"/.test(item.html) || !/aspect-ratio: 91 \/ 55/.test(item.css);
    return tall ? { w: 55, h: 91 } : { w: 91, h: 55 };
  }
  if (!RATIO.has(item.category)) return undefined;
  const m = item.css.match(/aspect-ratio: (\d+) \/ (\d+)/);
  const size = { w: Number(m?.[1]), h: Number(m?.[2]) };
  return Math.min(size.w, size.h) >= LEAST_MM ? size : undefined;
}
