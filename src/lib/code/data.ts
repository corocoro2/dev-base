import { catalog, itemNumber, type LoadedItem } from "../catalog";
import { url } from "../url";
import { takeHome } from "./take";
import { itemValue } from "./value";

/** 見本1件の公開データ。ページに出しているものと同じ元（item.json・style.css・markup.html）から作る */
export function itemData(item: LoadedItem, site?: URL | undefined): Record<string, unknown> {
  const c = catalog();
  const cat = c.categories.find((x) => x.id === item.category);
  if (!cat) throw new Error(`分類がありません: ${item.category}`);
  const no = itemNumber(c, item);
  const { html, css, js } = takeHome(item, cat);
  const vars = [...new Set(item.css.match(/--dc-[a-z0-9-]+/g) ?? [])];
  const value = itemValue(item, cat);
  const page = url(`n/${no}/`);
  return {
    no,
    id: item.id,
    name: item.name,
    ...(item.aliases.length > 0 ? { aliases: item.aliases } : {}),
    use: item.use,
    category: { id: cat.id, name: cat.name, definition: cat.definition },
    page: site ? new URL(page, site).href : page,
    ...(value ? { value } : {}),
    ...(css ? { html, css, vars } : {}),
    ...(js ? { js } : {}),
  };
}
