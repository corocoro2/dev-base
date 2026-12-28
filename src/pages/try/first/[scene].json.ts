// テストページが場面ごとに最初に読む、はじめの見本だけの束（/try/first/home.json）。
// ほかの形は、選ぶときに分類ごとに取り寄せる
import type { APIRoute, GetStaticPaths } from "astro";
import { catalog } from "../../../lib/catalog";
import { pieceOf } from "../../../lib/pieces";
import { partsIn, type SceneId, TRY_SCENES } from "../../../lib/try";

export const getStaticPaths = (() =>
  TRY_SCENES.map((s) => ({ params: { scene: s.id } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const c = catalog();
  const out = Object.fromEntries(
    partsIn(params.scene as SceneId).map((p) => {
      const it = c.items.find((x) => x.id === p.first && x.category === p.cat);
      if (!it) throw new Error(`テストページの見本がありません: ${p.cat} ${p.first}`);
      return [p.cat, pieceOf(c, it)];
    }),
  );
  return new Response(JSON.stringify(out), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
