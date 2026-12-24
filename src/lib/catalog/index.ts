// カタログの読み込みと横断検査。import.meta.glob でビルド時に読み込むので、Astro と Vitest の両方で同じ結果になる
import type { z } from "astro/zod";
import groupsJson from "../../../catalog/groups.json";
import vocabJson from "../../../catalog/vocab.json";
import {
  type Category,
  categorySchema,
  type Group,
  groupSchema,
  type Item,
  itemSchema,
  paramsByCategory,
  paramsByRenderMode,
  type Vocab,
  vocabSchema,
} from "../../schema";
import { checkSample } from "../guard";
import { pad2 } from "../num";

export interface LoadedItem extends Item {
  category: string;
  css: string;
  html: string;
}

export interface Catalog {
  groups: Group[];
  vocab: Vocab;
  categories: Category[];
  items: LoadedItem[];
}

export interface RawCatalog {
  groups: unknown;
  vocab: unknown;
  categories: Record<string, unknown>;
  items: Record<string, unknown>;
  styles: Record<string, string>;
  markups: Record<string, string>;
}

const catRe = /categories\/([^/]+)\/category\.json$/;
const itemRe = /categories\/([^/]+)\/items\/([^/]+)\/item\.json$/;

/** 生データを検査して組み立てる。誤りはまとめて1つの例外にする */
export function buildCatalog(raw: RawCatalog): Catalog {
  const errors: string[] = [];
  const g = groupSchema.array().safeParse((raw.groups as { groups?: unknown })?.groups);
  const v = vocabSchema.safeParse(raw.vocab);
  if (!g.success) errors.push(`groups.json: ${g.error.message}`);
  if (!v.success) errors.push(`vocab.json: ${v.error.message}`);
  const groups = g.success ? g.data : [];
  const vocab = v.success ? v.data : {};

  const categories: Category[] = [];
  for (const [path, data] of Object.entries(raw.categories)) {
    const folder = path.match(catRe)?.[1];
    const r = categorySchema.safeParse(data);
    if (!r.success) {
      errors.push(`${path}: ${r.error.message}`);
      continue;
    }
    if (r.data.id !== folder) errors.push(`${path}: id「${r.data.id}」がフォルダ名と違います`);
    categories.push(r.data);
  }

  const items: LoadedItem[] = [];
  for (const [path, data] of Object.entries(raw.items)) {
    const m = path.match(itemRe);
    if (!m) continue;
    const [, cat = "", folder = ""] = m;
    const r = itemSchema.safeParse(data);
    if (!r.success) {
      errors.push(`${path}: ${r.error.message}`);
      continue;
    }
    if (r.data.id !== folder) errors.push(`${path}: id「${r.data.id}」がフォルダ名と違います`);
    const dir = path.replace(/item\.json$/, "");
    items.push({
      ...r.data,
      category: cat,
      css: raw.styles[`${dir}style.css`] ?? "",
      html: raw.markups[`${dir}markup.html`] ?? "",
    });
  }

  errors.push(...crossCheck({ groups, vocab, categories, items }));
  if (errors.length) throw new Error(`カタログのデータに誤りがあります:\n- ${errors.join("\n- ")}`);
  const groupNo = new Map(groups.map((x) => [x.id, x.no]));
  categories.sort(
    (a, b) => (groupNo.get(a.group) ?? 0) - (groupNo.get(b.group) ?? 0) || a.no - b.no,
  );
  items.sort((a, b) => a.category.localeCompare(b.category) || a.no - b.no);
  return { groups: [...groups].sort((a, b) => a.no - b.no), vocab, categories, items };
}

/** 大分類の数の上限（要件 §4.1・ADR 0014） */
export const MAX_GROUPS = 11;

/** 分類と要素をまたぐ検査（要件 §10.2・§10.3） */
export function crossCheck(c: Catalog): string[] {
  const errors: string[] = [];
  const groupIds = new Set(c.groups.map((g) => g.id));
  const catById = new Map(c.categories.map((x) => [x.id, x]));
  const dup = <T>(xs: T[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

  for (const d of dup(c.groups.map((g) => g.no))) errors.push(`大分類の番号 ${d} が重複`);
  if (c.groups.length > MAX_GROUPS) errors.push(`大分類は${MAX_GROUPS}個まで`);
  for (const cat of c.categories) {
    if (!groupIds.has(cat.group)) errors.push(`${cat.id}: 大分類「${cat.group}」がありません`);
    for (const r of cat.related)
      if (!catById.has(r)) errors.push(`${cat.id}: 近い分類「${r}」がありません`);
    for (const a of cat.guide?.avoid ?? [])
      if (a.to && (!catById.has(a.to) || a.to === cat.id))
        errors.push(`${cat.id}: 代わりの分類「${a.to}」がありません`);
    for (const l of cat.lead)
      if (!c.items.some((i) => i.id === l && i.category === cat.id))
        errors.push(`${cat.id}: 先頭に置く見本「${l}」がこの分類にありません`);
    for (const d of dup(cat.lead)) errors.push(`${cat.id}: 先頭に置く見本「${d}」が重複`);
    for (const a of cat.attributes)
      if (a.type === "enum" && !c.vocab[a.vocab])
        errors.push(`${cat.id}: 決められた語「${a.vocab}」が vocab.json にありません`);
  }
  for (const g of c.groups) {
    // 移った分類の古い番号も欠番として数え、使い回しを止める
    const nos = c.categories.flatMap((x) =>
      [x, ...x.movedFrom].filter((p) => p.group === g.id).map((p) => p.no),
    );
    for (const d of dup(nos)) errors.push(`${g.id}: 分類の番号 ${d} が重複`);
  }
  for (const d of dup(c.items.map((i) => i.id))) errors.push(`要素の ID「${d}」が重複`);
  for (const cat of c.categories) {
    const its = c.items.filter((i) => i.category === cat.id);
    for (const d of dup(its.map((i) => i.no))) errors.push(`${cat.id}: 番号 ${d} が重複`);
    for (const d of dup(its.map((i) => i.name))) errors.push(`${cat.id}: 名前「${d}」が重複`);
  }
  for (const it of c.items) {
    const cat = catById.get(it.category);
    if (!cat) {
      errors.push(`${it.id}: 分類「${it.category}」がありません`);
      continue;
    }
    const ps =
      (paramsByCategory as Record<string, z.ZodType>)[cat.id] ??
      (paramsByRenderMode as Record<string, z.ZodType>)[cat.renderMode];
    const pr = ps?.safeParse(it.params);
    if (pr && !pr.success)
      errors.push(`${it.id}: params が「${cat.id}」の形と違います（${pr.error.message}）`);
    // 手入力の属性：決められた語から選ぶ
    for (const a of cat.attributes) {
      // trigger は item.trigger に持つ（下で検査）
      if (a.source !== "manual" || a.type !== "enum" || a.key === "trigger") continue;
      const v = it.attrs[a.key];
      if (typeof v !== "string") errors.push(`${it.id}: 属性「${a.key}」が必要です`);
      else if (!c.vocab[a.vocab]?.includes(v))
        errors.push(`${it.id}: 属性「${a.key}」の「${v}」は決められた語にありません`);
    }
    // 見本の HTML / CSS の許可リスト（要件 §10.4）
    for (const v of checkSample(it.html, it.css))
      errors.push(`${it.id}: ${v.message}（${v.rule}）`);
    if (cat.renderMode === "type-specimen" && !it.font)
      errors.push(`${it.id}: フォントはライセンスの項目（font）が必須`);
    for (const m of it.media ?? [])
      if (!cat.media.includes(m)) errors.push(`${it.id}: 媒体「${m}」は分類の範囲外`);
    if (cat.renderMode === "motion") {
      if (it.posterAt === undefined) errors.push(`${it.id}: 動きの要素は posterAt が必須`);
      if (!it.trigger) errors.push(`${it.id}: 動きの要素は trigger が必須`);
      else if (!c.vocab.trigger?.includes(it.trigger))
        errors.push(`${it.id}: trigger「${it.trigger}」は決められた語にありません`);
    }
  }
  return errors;
}

export function loadCatalog(): Catalog {
  return buildCatalog({
    groups: groupsJson,
    vocab: vocabJson,
    categories: import.meta.glob("../../../catalog/categories/*/category.json", {
      eager: true,
      import: "default",
    }),
    items: import.meta.glob("../../../catalog/categories/*/items/*/item.json", {
      eager: true,
      import: "default",
    }),
    styles: import.meta.glob("../../../catalog/categories/*/items/*/style.css", {
      eager: true,
      query: "?raw",
      import: "default",
    }),
    markups: import.meta.glob("../../../catalog/categories/*/items/*/markup.html", {
      eager: true,
      query: "?raw",
      import: "default",
    }),
  });
}

let cached: Catalog | undefined;
export const catalog = (): Catalog => {
  cached ??= loadCatalog();
  return cached;
};

/** 表示用の番号。大分類-分類-要素を2桁でつなぐ（例：07-01-03） */
export { pad2 };
export function categoryNumber(c: Catalog, cat: Category): string {
  const g = c.groups.find((x) => x.id === cat.group);
  return `${pad2(g?.no ?? 0)}-${pad2(cat.no)}`;
}
export function itemNumber(c: Catalog, item: LoadedItem): string {
  const cat = c.categories.find((x) => x.id === item.category);
  return cat ? `${categoryNumber(c, cat)}-${pad2(item.no)}` : pad2(item.no);
}
/** 声に出して呼べる形：名前と番号（例：波線 08-03-02） */
export const itemLabel = (c: Catalog, item: LoadedItem): string =>
  `${item.name} ${itemNumber(c, item)}`;
export const categoryPath = (cat: Category): string => `${cat.group}/${cat.id}/`;
/** 大分類を移る前の番号と URL。古いリンクを今のページへつなぐのに使う（ADR 0014） */
export const formerPlaces = (c: Catalog, cat: Category): { no: string; path: string }[] =>
  cat.movedFrom.map((p) => ({
    no: categoryNumber(c, { ...cat, ...p }),
    path: categoryPath({ ...cat, ...p }),
  }));
export const categoriesOf = (c: Catalog, groupId: string): Category[] =>
  c.categories.filter((x) => x.group === groupId);
/** 一覧での並び：先頭に置く見本、そのあと番号順 */
export function listedItems(c: Catalog, cat: Category): LoadedItem[] {
  const items = itemsOf(c, cat.id);
  const lead = cat.lead.flatMap((id) => items.filter((i) => i.id === id));
  return [...lead, ...items.filter((i) => !cat.lead.includes(i.id))];
}
export const itemsOf = (c: Catalog, categoryId: string): LoadedItem[] =>
  c.items.filter((x) => x.category === categoryId);
