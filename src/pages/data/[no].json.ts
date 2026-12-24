// 見本1件のデータ（/data/08-07-01.json）。AI の道具やスクリプトが、番号から HTML・CSS・値を引くためのもの
import type { APIRoute, GetStaticPaths } from "astro";
import { catalog, itemNumber, type LoadedItem } from "../../lib/catalog";
import { itemData } from "../../lib/code/data";

export const getStaticPaths = (() => {
  const c = catalog();
  return c.items.map((item) => ({ params: { no: itemNumber(c, item) }, props: { item } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ item: LoadedItem }> = ({ props, site }) =>
  new Response(JSON.stringify(itemData(props.item, site), null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
