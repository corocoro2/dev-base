// 見本1件の「持ち帰るもの」：HTML・CSS・JavaScript と、AI の道具に貼る指示文
import type { LoadedItem } from "../catalog";
import { behavior } from "./behavior";
import { type Portable, portable } from "./portable";

interface CategoryLike {
  name: string;
  renderMode: string;
  media: readonly string[];
  viewports?: unknown;
}
export interface TakeHome extends Portable {
  js: string;
}

export function takeHome(item: LoadedItem, cat: CategoryLike): TakeHome {
  if (!item.html || !item.css) return { html: "", css: "", js: "" };
  const ratio =
    cat.renderMode !== "sheet" ? undefined : cat.media.includes("web") ? "4 / 5" : "210 / 297";
  const { id, html, css, trigger } = item;
  return {
    ...portable({ id, css, html, ratio, wide: !!cat.viewports }),
    js: behavior({ id, html, trigger }),
  };
}

/** AI の道具に貼る指示文。{1}＝HTML、{2}＝CSS、{3}＝JavaScript が入る */
export function aiPrompt(item: LoadedItem, cat: CategoryLike, no: string, href: string): string {
  const vars = [...new Set(item.css.match(/--dc-[a-z0-9-]+/g) ?? [])];
  const js = behavior(item);
  return [
    `次の見本を、いまのプロジェクトに合わせて実装してください。`,
    `見本：${cat.name}「${item.name}」 ${no}${href ? `（${href}）` : ""}`,
    item.use ? `用途：${item.use}` : "",
    "",
    "守ること：",
    "- 並び・余白・角の丸み・線の太さ・文字の大きさの比率は、見本のとおりにする",
    `- 色は CSS 変数（${vars.join("、") || "なし"}）で決める。プロジェクトに色の決まりがあれば、それを変数に割り当てる`,
    "- 文字と絵は仮のもの。実際の内容に差し替える",
    "- キーボードで操作でき、フォーカスの枠が見えること。「視差効果を減らす」設定では動きを止めること",
    `- クラス名は、プロジェクトの付け方に合わせて変えてよい（.dc-${item.id} は見本用の外枠）`,
    "",
    "HTML:",
    "```html",
    "{1}",
    "```",
    "",
    "CSS:",
    "```css",
    "{2}",
    "```",
    ...(js ? ["", "JavaScript:", "```js", "{3}", "```"] : []),
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n");
}
