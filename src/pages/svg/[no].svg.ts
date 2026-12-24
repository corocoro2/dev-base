// 絵と模様の SVG ファイル（/svg/08-07-01.svg）。番号を名前にして、保存したあとも出どころがわかるようにする
import type { APIRoute, GetStaticPaths } from "astro";
import { catalog, itemNumber } from "../../lib/catalog";
import { svgFile } from "../../lib/svgfile";

export const getStaticPaths = (() => {
  const c = catalog();
  return c.items.flatMap((item) => {
    const svg = svgFile(item);
    return svg ? [{ params: { no: itemNumber(c, item) }, props: { svg } }] : [];
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(`${props.svg}\n`, { headers: { "Content-Type": "image/svg+xml" } });
