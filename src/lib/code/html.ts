// 見本の HTML を、字下げした読みやすい形に整える。
// 改行を足すのは、足しても空白が画面に出ないところ（ブロック要素の前後と SVG の中）だけ

interface El {
  open: string;
  name: string;
  close: string;
  kids: (El | string)[];
}

const VOID = new Set(["area", "br", "col", "hr", "img", "input", "source", "wbr"]);
const BLOCK = new Set(
  "article aside blockquote caption colgroup col dd details dialog div dl dt fieldset figcaption figure footer h1 h2 h3 h4 h5 h6 header hr legend li main nav ol optgroup option p section select summary table tbody td tfoot th thead tr ul".split(
    " ",
  ),
);
const RAW = new Set(["pre", "textarea"]);
/** 1行に収める長さ */
const LINE = 88;

function parse(html: string): El {
  const root: El = { open: "", name: "", close: "", kids: [] };
  const stack = [root];
  const top = () => stack[stack.length - 1] as El;
  for (const [t] of html.matchAll(
    /<!--[\s\S]*?-->|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^>"'])*>|[^<]+|</g,
  )) {
    const tag = /^<(\/?)([a-zA-Z][\w-]*)/.exec(t);
    if (!tag) {
      top().kids.push(t);
      continue;
    }
    const name = (tag[2] ?? "").toLowerCase();
    if (tag[1]) {
      const at = stack.findLastIndex((e) => e.name === name);
      if (at > 0) {
        (stack[at] as El).close = t;
        stack.length = at;
      }
      continue;
    }
    const el: El = { open: t, name, close: "", kids: [] };
    top().kids.push(el);
    if (!VOID.has(name) && !t.endsWith("/>")) stack.push(el);
  }
  return root;
}

const flat = (n: El | string): string =>
  typeof n === "string" ? n : n.open + n.kids.map(flat).join("") + n.close;
const isBlock = (n: El | string | undefined) => typeof n === "object" && BLOCK.has(n.name);
const hasBlock = (n: El | string): boolean =>
  typeof n === "object" && n.kids.some((k) => isBlock(k) || hasBlock(k));

/** 前後に空白を足さずに書き出す。長い SVG だけは、中を行に分ける */
function tight(n: El | string, depth: number): string {
  if (typeof n === "string") return n;
  if (n.name === "svg" && flat(n).length > LINE) return print(n, depth, false).trim();
  return n.open + n.kids.map((k) => tight(k, depth)).join("") + n.close;
}

/** 子どうしの、改行してよい切れ目で分けた行 */
function rows(el: El, inSvg: boolean): (El | string)[][] {
  const kids = el.kids.filter((k) => typeof k !== "string" || k.trim());
  const out: (El | string)[][] = [];
  kids.forEach((k, i) => {
    if (i === 0 || inSvg || isBlock(k) || isBlock(kids[i - 1])) out.push([k]);
    else {
      // 元からあった空白は、行の中に1つ残す
      const row = out[out.length - 1] as (El | string)[];
      const before = el.kids[el.kids.indexOf(k) - 1];
      if (typeof before === "string" && !before.trim()) row.push(" ");
      row.push(k);
    }
  });
  return out;
}

function print(el: El, depth: number, inSvg: boolean): string {
  const pad = "  ".repeat(depth);
  const one = flat(el).trim();
  const svg = inSvg || el.name === "svg";
  if (RAW.has(el.name) || (!hasBlock(el) && one.length <= LINE)) return pad + one;
  const textInSvg = svg && el.kids.some((k) => typeof k === "string" && k.trim());
  const list = textInSvg ? [] : rows(el, svg);
  // 文の途中に入る要素は、前後に空白を足すと見た目が変わるので開かない
  const safe = svg || BLOCK.has(el.name) || (isBlock(list[0]?.[0]) && isBlock(list.at(-1)?.at(-1)));
  if (textInSvg) return pad + one;
  // 文だけが1行入る要素は、タグの内側に改行を足さない（並べ方によっては高さが変わる）
  const sentence = !svg && list.length === 1 && (list[0]?.length ?? 0) > 1;
  if (list.length === 0 || !safe || sentence) return pad + tight(el, depth);
  return [pad + el.open, ...list.map((r) => row(r, depth + 1, svg)), pad + el.close].join("\n");
}

function row(r: (El | string)[], depth: number, inSvg: boolean): string {
  const [only] = r;
  if (r.length === 1 && typeof only === "object") return print(only, depth, inSvg);
  return (
    "  ".repeat(depth) +
    r
      .map((n) => tight(n, depth))
      .join("")
      .trim()
  );
}

export function formatHtml(html: string): string {
  return rows(parse(html.trim()), false)
    .map((r) => row(r, 0, false))
    .join("\n");
}
