// 全見本の目次（/data/index.json）：番号・名前・用途・分類と、1件ずつのデータの場所
import type { APIRoute } from "astro";
import { catalog, itemNumber } from "../../lib/catalog";
import { url } from "../../lib/url";

export const GET: APIRoute = ({ site }) => {
  const c = catalog();
  const abs = (p: string) => (site ? new URL(url(p), site).href : url(p));
  return new Response(
    JSON.stringify({
      data: abs("data/{no}.json"),
      page: abs("n/{no}/"),
      categories: c.categories.map((x) => ({
        id: x.id,
        name: x.name,
        definition: x.definition,
        guide: x.guide,
        items: c.items
          .filter((i) => i.category === x.id)
          .map((i) => ({
            no: itemNumber(c, i),
            id: i.id,
            name: i.name,
            aliases: i.aliases,
            use: i.use,
          })),
      })),
    }),
    { headers: { "Content-Type": "application/json; charset=utf-8" } },
  );
};
