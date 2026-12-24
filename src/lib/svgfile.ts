// 絵や模様の見本を、単体の SVG ファイルにする（Illustrator などでも開けるように）。
// 影の中でしか効かない書き方をやめる：var(--x, 色) は予備の色に、class は外す
import type { LoadedItem } from "./catalog";

/** 1枚の SVG として保存できる分類 */
const SINGLE = new Set(["spot", "pattern"]);

export function svgFile(item: Pick<LoadedItem, "category" | "html">): string | undefined {
  const html = item.html.trim();
  if (!SINGLE.has(item.category) || !/^<svg\b[\s\S]*<\/svg>$/.test(html)) return undefined;
  const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(html);
  if (!box) return undefined;
  // 大きさは viewBox の4倍。どの大きさでも粗くならないが、開いた直後に見やすいように
  const [w, h] = [Number(box[1]) * 4, Number(box[2]) * 4];
  return html
    .replace(/ class="[^"]*"/g, "")
    .replace(/var\(--[\w-]+,\s*([^()]+)\)/g, "$1")
    .replace(/^<svg/, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`);
}
