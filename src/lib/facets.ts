// 並べ替え・絞り込みに使う客観属性（要件 §4.4）。言葉の解釈を挟まない数値と決められた語だけ

import type { Category } from "../schema";
import type { LoadedItem } from "./catalog";
import { contrast, normalizeHex, oklch, WCAG } from "./color";
import { colorSetSpecs } from "./colorsets";
import { durationMs, motionProperties } from "./extract";
import { tokenSpecs } from "./tokens";

export interface SortOption {
  key: string;
  label: string;
}
export interface FilterOption {
  key: string;
  label: string;
  values: string[];
}

/** カードに付ける属性：並べ替え用の数値（s-）と絞り込み用の語（f-。複数は | 区切り） */
export function facetsOf(item: LoadedItem, cat: Category): Record<string, string> {
  const out: Record<string, string> = {};
  if (cat.renderMode === "motion") {
    out["s-dur"] = String(durationMs(item.css) ?? 0);
    out["f-trigger"] = item.trigger ?? "";
    out["f-prop"] = motionProperties(item.css).join("|");
  }
  const set = colorSetSpecs[cat.id];
  if (set?.sort) out["s-v"] = String(set.sort.value(item.params));
  if (cat.renderMode === "swatch" && typeof item.params.hex === "string") {
    const hex = normalizeHex(String(item.params.hex));
    const o = oklch(hex);
    out["s-l"] = o.l.toFixed(4);
    out["s-c"] = o.c.toFixed(4);
    out["s-h"] = o.c < 0.02 ? "999" : o.h.toFixed(1); // 無彩色は色相の最後へ
    const aa: string[] = [];
    if (contrast(hex, "#ffffff") >= WCAG.text) aa.push("白地で AA");
    if (contrast(hex, "#000000") >= WCAG.text) aa.push("黒地で AA");
    out["f-aa"] = aa.join("|");
  }
  const token = cat.renderMode === "token-sample" ? tokenSpecs[cat.id] : undefined;
  if (token) out["s-v"] = String(token.sort.value(item.params));
  if (cat.id === "border") out["f-style"] = String(item.params.style);
  if (cat.renderMode === "type-specimen") {
    out["s-v"] = String(Number(item.params.familyWeights));
    out["f-typeface"] = String(item.attrs.typeface ?? "");
  }
  return out;
}

export function sortsFor(cat: Category): SortOption[] {
  const base = [{ key: "no", label: "番号" }];
  if (cat.renderMode === "motion") return [...base, { key: "dur", label: "長さ" }];
  if (cat.renderMode === "type-specimen") return [...base, { key: "v", label: "太さの数" }];
  const set = colorSetSpecs[cat.id];
  if (set?.sort) return [...base, { key: "v", label: set.sort.label }];
  if (cat.renderMode === "swatch")
    return [
      ...base,
      { key: "l", label: "明るさ" },
      { key: "h", label: "色相" },
      { key: "c", label: "鮮やかさ" },
    ];
  const token = cat.renderMode === "token-sample" ? tokenSpecs[cat.id] : undefined;
  if (token) return [...base, { key: "v", label: token.sort.label }];
  return base;
}

/** 絞り込みの選択肢。見本に実際に出てくる語だけを、出てくる順に */
export function filtersFor(items: LoadedItem[], cat: Category): FilterOption[] {
  const collect = (key: string) => {
    const vals: string[] = [];
    for (const it of items)
      for (const v of (facetsOf(it, cat)[key] ?? "").split("|"))
        if (v && !vals.includes(v)) vals.push(v);
    return vals;
  };
  const out: FilterOption[] = [];
  if (cat.renderMode === "motion") {
    const t = collect("f-trigger");
    if (t.length > 1) out.push({ key: "trigger", label: "きっかけ", values: t });
    const p = collect("f-prop");
    if (p.length > 1) out.push({ key: "prop", label: "動かす性質", values: p });
  }
  if (cat.renderMode === "swatch") {
    const a = collect("f-aa");
    if (a.length > 0) out.push({ key: "aa", label: "文字色", values: a });
  }
  if (cat.renderMode === "type-specimen") {
    const t = collect("f-typeface");
    if (t.length > 1) out.push({ key: "typeface", label: "分類", values: t });
  }
  if (cat.id === "border") {
    const s = collect("f-style");
    if (s.length > 1) out.push({ key: "style", label: "種類", values: s });
  }
  return out;
}
