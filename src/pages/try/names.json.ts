// テストページで名前・番号から探すための目録（/try/names.json）：[分類, ID, 番号, 名前, 探す言葉]
import type { APIRoute } from "astro";
import { catalog, itemNumber } from "../../lib/catalog";
import { TRY_CATEGORIES } from "../../lib/try";

export const GET: APIRoute = () => {
  const c = catalog();
  const cats = new Set([...TRY_CATEGORIES, "font", "scheme", "dark-mode", "color"]);
  const label = new Map(c.categories.map((x) => [x.id, x.name]));
  const list = c.items
    .filter((i) => cats.has(i.category))
    .map((i) => [
      i.category,
      i.id,
      itemNumber(c, i),
      i.name,
      [
        label.get(i.category),
        ...(i.aliases ?? []),
        i.category === "font" ? i.attrs.typeface : "",
        i.category === "color" ? i.params.hex : "",
      ]
        .filter(Boolean)
        .join(" "),
    ]);
  return new Response(JSON.stringify(list), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
