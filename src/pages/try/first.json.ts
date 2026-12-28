// テストページが最初に読む、はじめの見本だけの束（/try/first.json）。ほかの形は、選ぶときに分類ごとに取り寄せる
import type { APIRoute } from "astro";
import { catalog } from "../../lib/catalog";
import { pieceOf } from "../../lib/pieces";
import { TRY_PARTS } from "../../lib/try";

export const GET: APIRoute = () => {
  const c = catalog();
  const out = Object.fromEntries(
    TRY_PARTS.map((p) => {
      const it = c.items.find((x) => x.id === p.first && x.category === p.cat);
      if (!it) throw new Error(`テストページの見本がありません: ${p.cat} ${p.first}`);
      return [p.cat, pieceOf(c, it)];
    }),
  );
  return new Response(JSON.stringify(out), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
