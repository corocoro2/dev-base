// 組み立てる画面・テストページへ渡す、見本1件ぶんのデータ
import type { Piece } from "./build";
import { type Catalog, itemNumber, type LoadedItem } from "./catalog";
import { isInfinite } from "./extract";
import { partHtml } from "./preview";
import { realSize } from "./realsize";

export const pieceOf = (c: Catalog, it: LoadedItem): Piece => ({
  id: it.id,
  no: itemNumber(c, it),
  name: it.name,
  css: it.css,
  html: partHtml(it.html),
  ...(it.category === "name-card" && realSize(it)?.w === 55 ? { tall: true } : {}),
  ...(isInfinite(it.css) ? { loop: true } : {}),
});
