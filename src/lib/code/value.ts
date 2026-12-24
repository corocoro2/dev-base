import type { LoadedItem } from "../catalog";
import { colorSetSpecs } from "../colorsets";
import { fontFamilyCss } from "../fonts";
import { tokenSpecs } from "../tokens";

/** 値だけを持ち帰る見本（色・数値・書体）の CSS */
export function itemValue(
  item: LoadedItem,
  cat: { id: string; renderMode: string },
): string | undefined {
  if (cat.renderMode === "swatch")
    return colorSetSpecs[cat.id]?.css(item.params) ?? String(item.params.hex);
  if (cat.renderMode === "token-sample") return tokenSpecs[cat.id]?.css(item.params);
  if (cat.renderMode === "type-specimen")
    return fontFamilyCss(String(item.params.family), String(item.attrs.typeface ?? ""));
  return undefined;
}
