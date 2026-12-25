// 見本を「どこに貼っても同じに見え、貼り先を壊さない」形にする（ADR 0016）。
// サイトの中では影の枠（Shadow DOM）が守っていることを、1つの外枠（.dc-<ID>）と CSS の入れ子で肩代わりする
import { stripDemo } from ".";
import { formatHtml } from "./html";

export interface PortableInput {
  id: string;
  css: string;
  html: string;
  /** 紙面・ページ全体：枠の縦横比（例：210 / 297）。中身は枠いっぱいに広がる */
  ratio?: string | undefined;
  /** 枠の幅いっぱいに広がる見本（区画・ヘッダーなど）。まん中寄せにしない */
  wide?: boolean | undefined;
}
export interface Portable {
  html: string;
  css: string;
}

interface Rule {
  head: string;
  /** 波かっこの中身。@import のような中身の無い文は undefined */
  body?: string;
}

/** いちばん外側の規則に分ける（コメントは落とす） */
export function rules(css: string): Rule[] {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Rule[] = [];
  let i = 0;
  while (i < s.length) {
    const open = s.indexOf("{", i);
    if (open < 0) break;
    let depth = 1;
    let j = open + 1;
    for (; j < s.length && depth > 0; j++) {
      if (s[j] === "{") depth++;
      else if (s[j] === "}") depth--;
    }
    out.push({ head: s.slice(i, open).trim(), body: s.slice(open + 1, j - 1) });
    i = j;
  }
  return out;
}

const dedent = (s: string): string => {
  const lines = s.replace(/^\n+|\s+$/g, "").split("\n");
  const pad = Math.min(
    ...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)?.[0].length ?? 0),
  );
  return lines.map((l) => l.slice(Number.isFinite(pad) ? pad : 0)).join("\n");
};
const indent = (s: string): string =>
  s
    .split("\n")
    .map((l) => (l ? `  ${l}` : l))
    .join("\n");

/** 動きの名前に ID を付ける（ほかの見本や貼り先の @keyframes とぶつからないように） */
function renameMotion(text: string, names: string[], id: string): string {
  if (names.length === 0) return text;
  const re = new RegExp(`(^|[\\s,:])(${names.join("|")})(?=[\\s,;"']|$)`, "g");
  return text.replace(
    /(animation(?:-name)?\s*:)([^;}"]*)/g,
    (_, k: string, v: string) =>
      `${k}${v.replace(re, (_m, pre: string, n: string) => `${pre}dc-${id}-${n}`)}`,
  );
}

/** 2つの見本を同じページに貼っても、選択肢の組が混ざらないよう name に番号を付ける */
const renameRadios = (html: string, id: string): string =>
  html.replace(/<input\b[^>]*\btype="radio"[^>]*>/g, (tag) =>
    tag.replace(/\bname="([^"]*)"/, `name="${id}-$1"`),
  );

const isAt = (r: Rule, name: string) => r.head.startsWith(`@${name}`);

/** 入れ子に置く規則の書き方。:host は外枠そのもの（&） */
function nested(list: Rule[]): string {
  return list
    .map((r) => {
      const body = dedent(r.body ?? "");
      if (/^@(media|supports|container|layer)\b/.test(r.head))
        return `${r.head} {\n${indent(nested(rules(r.body ?? "")))}\n}`;
      return `${r.head.replace(/:host\b/g, "&")} {\n${indent(body)}\n}`;
    })
    .join("\n");
}

export function portable({ id, css, html, ratio, wide }: PortableInput): Portable {
  const root = `.dc-${id}`;
  const list = rules(stripDemo(css));
  const frames = list.filter((r) => isAt(r, "keyframes"));
  const names = frames.map((r) => r.head.replace("@keyframes", "").trim());
  const rest = list.filter((r) => !isAt(r, "keyframes"));

  // 幅に応じて形が変わる見本は、外枠を「幅を測る入れ物」にして中にもう1枚置く
  const fill = !!ratio || !!wide;
  const boxed = !!ratio || /@container|\dcq(w|i|h|b|min|max)\b/.test(css);
  const inner = boxed ? `${root} > .dc-in` : root;

  // 見本の土台（public/item-base.css のうち、見た目に効くものだけ）
  const base = [
    ...(fill ? ["display: block;"] : ["display: grid;", "place-items: center;"]),
    "box-sizing: border-box;",
    "color: var(--dc-ink, #22252b);",
    "font-size: 14px;",
    "line-height: 1.5;",
    "word-break: auto-phrase;",
    "text-wrap: pretty;",
  ];
  // :host だけの規則は、土台と同じ所にまとめる（同じ性質は後から書いたほうが勝つ）
  const host = rest.filter((r) => r.head === ":host").map((r) => dedent(r.body ?? ""));
  // 枠いっぱいに広げる見本では、外枠の並べ方と余白は枠の側（サイト）が決めている
  if (fill)
    for (let i = 0; i < host.length; i++)
      host[i] = (host[i] ?? "").replace(
        /^(display|place-items|padding|padding-[a-z]+|min-height)\s*:[^;]*;\n?/gm,
        "",
      );
  const own = rest.filter((r) => r.head !== ":host");
  const props = new Set(host.join("\n").match(/^[a-z-]+(?=\s*:)/gm) ?? []);
  const decls = [...base.filter((d) => !props.has(d.split(":")[0] ?? "")), ...host].join("\n");
  const still =
    frames.length > 0 &&
    // 見本が自分で動きを止めていれば足さない。transition だけ止めている見本には要る
    !rest.some((r) => /prefers-reduced-motion/.test(r.head) && /\banimation/.test(r.body ?? "")) &&
    "@media (prefers-reduced-motion: reduce) {\n  &,\n  *,\n  *::before,\n  *::after {\n    animation: none !important;\n  }\n}";

  const blocks = [
    boxed &&
      `${root} {\n  container-type: inline-size;${ratio ? `\n  aspect-ratio: ${ratio};` : ""}\n}`,
    `${inner} {\n${indent(
      [
        decls,
        ratio && !props.has("height") ? "height: 100%;" : "",
        "p {\n  margin: 0;\n}",
        /<button/.test(html) ? "button {\n  font: inherit;\n}" : "",
        nested(own),
        still || "",
      ]
        .filter(Boolean)
        .join("\n"),
    )}\n}`,
    ...frames.map(
      (r, i) => `@keyframes dc-${id}-${names[i]} {\n${indent(dedent(r.body ?? ""))}\n}`,
    ),
  ];
  const marked = renameRadios(html.trim(), id);
  const body = boxed ? `<div class="dc-in">${marked}</div>` : marked;
  return {
    css: renameMotion(blocks.filter(Boolean).join("\n"), names, id),
    html: formatHtml(renameMotion(`<div class="dc-${id}">${body}</div>`, names, id)),
  };
}
