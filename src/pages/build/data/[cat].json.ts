// 組み立てる画面・テストページが取り寄せる、分類1つぶんの見本（/build/data/hero.json）
import type { APIRoute, GetStaticPaths } from "astro";
import { BUILD_CATEGORIES } from "../../../lib/build";
import { catalog, itemsOf } from "../../../lib/catalog";
import { PAPER_CATEGORIES } from "../../../lib/paper-build";
import { pieceOf } from "../../../lib/pieces";
import { TRY_CATEGORIES } from "../../../lib/try";

export const getStaticPaths = (() =>
  [...new Set([...BUILD_CATEGORIES, ...PAPER_CATEGORIES, ...TRY_CATEGORIES])].map((cat) => ({
    params: { cat },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const c = catalog();
  return new Response(JSON.stringify(itemsOf(c, params.cat ?? "").map((it) => pieceOf(c, it))), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
