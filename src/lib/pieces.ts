// 組み立てる画面・テストページへ渡す、見本1件ぶんのデータ
import type { Piece } from "./build";
import { type Catalog, itemNumber, type LoadedItem } from "./catalog";
import { gradientValue } from "./colorsets";
import { isInfinite } from "./extract";
import { partHtml } from "./preview";
import { realSize } from "./realsize";
import { tokenSpecs } from "./tokens";
import { TOKENS } from "./try";

type Params = Record<string, unknown>;
/** グラフの系列に当てる数 */
const SERIES = 6;
function tokenOf(cat: string, p: Params): string {
  if (cat === "gradient") return `background-image: ${gradientValue(p)};`;
  if (cat === "chart-colors") {
    const list = p.colors as string[];
    return Array.from({ length: SERIES }, (_, i) => `--c${i + 1}: ${list[i % list.length]};`).join(
      " ",
    );
  }
  return tokenSpecs[cat]?.css(p) ?? "";
}
/** 値だけの見本を、選ぶ欄で見せるための小さな絵 */
function tokenView(cat: string, token: string): { css: string; html: string } {
  const box = (rule: string, html = '<div class="x"></div>') => ({
    css: `.x { box-sizing: border-box; width: 150px; height: 90px; margin: auto; ${rule} }`,
    html,
  });
  if (cat === "radius") return box(`background: var(--dc-main, #1f3a5f); ${token}`);
  if (cat === "shadow") return box(`background: #ffffff; ${token}`);
  if (cat === "gradient") return box(`width: 200px; height: 130px; ${token}`);
  if (cat === "type-scale")
    return box(
      `width: auto; height: auto; white-space: nowrap; ${token}`,
      '<p class="x">朝の店</p>',
    );
  if (cat === "spacing")
    return box(
      `display: flex; justify-content: center; width: 260px; ${token} } .x i { flex: none; width: 60px; background: var(--dc-main, #1f3a5f);`,
      '<div class="x"><i></i><i></i></div>',
    );
  if (cat === "chart-colors")
    return box(
      `display: flex; align-items: end; width: 220px; height: 110px; ${token} } .x i { flex: 1;`,
      `<div class="x">${[90, 60, 100, 45, 75, 55]
        .slice(0, new Set(token.match(/#\w+/g)).size)
        .map((h, i) => `<i style="height:${h}%;background:var(--c${i + 1})"></i>`)
        .join("")}</div>`,
    );
  return box(token);
}

export const pieceOf = (c: Catalog, it: LoadedItem): Piece => {
  const token = TOKENS.has(it.category) ? tokenOf(it.category, it.params as Params) : "";
  const view = token ? tokenView(it.category, token) : it;
  return {
    id: it.id,
    no: itemNumber(c, it),
    name: it.name,
    css: view.css,
    html: partHtml(view.html),
    ...(it.category === "name-card" && realSize(it)?.w === 55 ? { tall: true } : {}),
    ...(token ? { token } : {}),
    ...(it.trigger ? { trigger: it.trigger } : {}),
    ...(isInfinite(it.css) ? { loop: true } : {}),
  };
};
