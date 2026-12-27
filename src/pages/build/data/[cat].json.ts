// 組み立てる画面が取り寄せる、分類1つぶんの見本（/build/data/hero.json）
import type { APIRoute, GetStaticPaths } from "astro";
import { BUILD_CATEGORIES, type Piece } from "../../../lib/build";
import { catalog, itemNumber, itemsOf } from "../../../lib/catalog";
import { isInfinite } from "../../../lib/extract";
import { PAPER_CATEGORIES } from "../../../lib/paper-build";
import { partHtml } from "../../../lib/preview";
import { realSize } from "../../../lib/realsize";

export const getStaticPaths = (() =>
  [...BUILD_CATEGORIES, ...PAPER_CATEGORIES].map((cat) => ({
    params: { cat },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const c = catalog();
  const list: Piece[] = itemsOf(c, params.cat ?? "").map((it) => ({
    id: it.id,
    no: itemNumber(c, it),
    name: it.name,
    css: it.css,
    html: partHtml(it.html),
    ...(it.category === "name-card" && realSize(it)?.w === 55 ? { tall: true } : {}),
    ...(isInfinite(it.css) ? { loop: true } : {}),
  }));
  return new Response(JSON.stringify(list), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
