// ビルド時だけ使う：見本ごとの検索用の文字列を作る（pages/search）
import type { Category } from "../schema";
import { ALIASES } from "./aliases";
import { type Catalog, itemNumber, type LoadedItem } from "./catalog";
import { facetsOf } from "./facets";
import { normalizeText, visibleText } from "./search";

const MEDIA = { web: "Web ウェブ", print: "紙 印刷" } as const;

const values = (o: Record<string, unknown>): string[] =>
  Object.values(o).flatMap((v) =>
    typeof v === "string" || typeof v === "number"
      ? [String(v)]
      : Array.isArray(v)
        ? v.filter((x) => typeof x === "string" || typeof x === "number").map(String)
        : [],
  );

export function searchTextOf(c: Catalog, item: LoadedItem, cat: Category): string {
  const group = c.groups.find((g) => g.id === cat.group);
  const facets = Object.entries(facetsOf(item, cat))
    .filter(([k]) => k.startsWith("f-"))
    .flatMap(([, v]) => v.split("|"));
  const parts = [
    group?.name ?? "",
    cat.name,
    cat.reading,
    cat.definition,
    ...(ALIASES[cat.id] ?? []),
    cat.id,
    itemNumber(c, item),
    item.name,
    item.id,
    ...(item.media ?? cat.media).map((m) => MEDIA[m]),
    item.trigger ?? "",
    item.use ?? "",
    ...facets,
    ...values(item.params),
    ...values(item.attrs),
    visibleText(item.html),
  ];
  return normalizeText(parts.join(" "));
}
