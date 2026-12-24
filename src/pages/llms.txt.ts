// AI の道具向けの案内（https://llmstxt.org/ の形）
import type { APIRoute } from "astro";
import { catalog, categoriesOf, categoryPath } from "../lib/catalog";
import { url } from "../lib/url";

export const GET: APIRoute = ({ site }) => {
  const c = catalog();
  const abs = (p: string) => (site ? new URL(url(p), site).href : url(p));
  const lines = [
    "# dev-base カタログ",
    "",
    `> Web と印刷物の部品・配色・文字・動きの見本 ${c.items.length}件。すべてに 3段の番号（例 04-01-01）と名前がある。`,
    "",
    "番号がわかっているときは、HTML のページではなく JSON を読む。",
    "",
    `- [全見本の目次](${abs("data/index.json")}): 分類・番号・名前・用途と、分類ごとの解説（使う時・使わない時・目安の値・操作）`,
    `- 1件のデータ: ${abs("data/{番号}.json")}（HTML・CSS・JavaScript・値・CSS 変数の一覧）`,
    `- 1件のページ: ${abs("n/{番号}/")}`,
    "",
    "コードは .dc-{ID} の外枠の中だけに効く。色は var(--dc-*, 既定の色) の形で、変数を決めると変わる。",
    ...c.groups.flatMap((g) => [
      "",
      `## ${g.name}`,
      "",
      ...categoriesOf(c, g.id).map(
        (x) => `- [${x.name}](${abs(categoryPath(x))}): ${x.definition}`,
      ),
    ]),
  ];
  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
