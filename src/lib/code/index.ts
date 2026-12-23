// 見本のコードを「持ち帰る形」に整える。サイトの実演用の指定（:host([data-demo])）は外す
export { formatHtml } from "./html";
export { paint, pieces } from "./paint";

const DEMO = ":host([data-demo])";

/** セレクタの並びのうち実演用のものを外す。全部外れた規則は規則ごと消す */
export function stripDemo(css: string): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open === -1) {
      out += css.slice(i);
      break;
    }
    const prelude = css.slice(i, open);
    // 対応する閉じかっこを探す
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    const body = css.slice(open + 1, j - 1);
    const head = prelude.trim();
    if (head.startsWith("@")) {
      // @keyframes などはそのまま。@media・@supports は中身も同じ処理をする
      const inner = /^@(media|supports|container|layer)\b/.test(head) ? stripDemo(body) : body;
      out += `${prelude}{${inner}}`;
    } else {
      const lead = prelude.match(/^\s*/)?.[0] ?? "";
      const kept = head
        .split(/,(?![^(]*\))/)
        .map((s) => s.trim())
        .filter((s) => s && !s.includes(DEMO));
      if (kept.length > 0) out += `${lead}${kept.join(",\n")} {${body}}`;
    }
    i = j;
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
