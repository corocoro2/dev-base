// 見本の HTML / CSS の許可リスト検査（要件 §10.4）。ビルドとテストで全見本にかける。
// 自動で足す見本（M5）も、ここを通らなければ載らない。
//
// HTML：許可した要素・属性だけ。スクリプト・外部への参照・イベント属性は不可
// CSS ：@import・url()・@font-face など外部を読むものは不可。:host は決めた形だけ。
//       色は var(--x, 予備の色) の予備か、無彩色（黒・白・灰の濃淡）だけ（ほかは CSS 変数から読む）

import * as csstree from "css-tree";
import { type DefaultTreeAdapterMap, parseFragment } from "parse5";

export interface Violation {
  rule: string;
  message: string;
}

// —— HTML ——
const ELEMENTS = new Set(
  (
    "a abbr article aside b blockquote br button caption cite code col colgroup dd del details dfn div dl dt em " +
    "fieldset figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i input ins kbd label legend li main mark meter " +
    "nav ol optgroup option output p pre progress q rp rt ruby s samp search section select small span strong sub summary sup table " +
    "tbody td textarea tfoot th thead time tr u ul var wbr " +
    // SVG（図形だけ。外部を読む use・image・foreignObject は入れない）
    "svg g path circle ellipse rect line polyline polygon defs lineargradient radialgradient pattern stop title desc"
  ).split(" "),
);
const ATTRS = new Set(
  (
    "class id style type role href tabindex name for value placeholder scope colspan rowspan checked disabled " +
    "selected readonly required open hidden lang dir title datetime min max step maxlength autocomplete inputmode " +
    "width height viewbox d cx cy r rx ry x y x1 y1 x2 y2 points fill stroke stroke-width stroke-linecap " +
    "stroke-linejoin stroke-dasharray stroke-dashoffset pathlength preserveaspectratio offset stop-color " +
    "stop-opacity transform opacity fill-rule clip-rule gradientunits gradienttransform patternunits patterntransform xmlns focusable"
  ).split(" "),
);

type Node = DefaultTreeAdapterMap["childNode"];

export function checkHtml(html: string): Violation[] {
  const out: Violation[] = [];
  const walk = (nodes: Node[]) => {
    for (const n of nodes) {
      if (n.nodeName === "#comment" || n.nodeName === "#text") continue;
      if (!("tagName" in n)) continue;
      const tag = n.tagName.toLowerCase();
      if (!ELEMENTS.has(tag)) out.push({ rule: "html-element", message: `使えない要素 <${tag}>` });
      for (const a of n.attrs) {
        const name = (a.prefix ? `${a.prefix}:${a.name}` : a.name).toLowerCase();
        const value = a.value;
        if (/^on/.test(name))
          out.push({ rule: "html-event", message: `イベント属性 ${name} は使えない` });
        else if (!ATTRS.has(name) && !/^(aria|data)-[a-z0-9-]+$/.test(name))
          out.push({ rule: "html-attr", message: `使えない属性 ${name}（<${tag}>）` });
        if (/^\s*(javascript|vbscript|data):/i.test(value) || /javascript:/i.test(value))
          out.push({ rule: "html-scheme", message: `${name} に javascript: などは書けない` });
        // 塗りの参照は、同じ SVG の中の模様・グラデーションだけ
        if (name !== "style" && /url\(/i.test(value) && !/^url\(#[\w-]+\)$/.test(value.trim()))
          out.push({ rule: "html-url", message: `${name} の url() は中の #id だけ` });
        if (name === "href" && !/^#[\w-]*$/.test(value))
          out.push({
            rule: "html-href",
            message: `リンク先はページ内（#…）だけ：${value.slice(0, 40)}`,
          });
        if (name === "tabindex" && Number(value) > 0)
          out.push({ rule: "html-tabindex", message: "tabindex は 0 か -1 だけ" });
        if (name === "style") out.push(...checkDeclarations(value));
      }
      const kids = "content" in n ? (n.content as { childNodes: Node[] }).childNodes : n.childNodes;
      walk(kids);
    }
  };
  walk(parseFragment(html).childNodes);
  return out;
}

// —— CSS ——
const AT_RULES = new Set(["keyframes", "media", "container", "supports"]);
const BAD_FUNCS = new Set([
  "expression",
  "image",
  "image-set",
  "-webkit-image-set",
  "src",
  "element",
]);
const BAD_PROPS = new Set(["behavior", "-moz-binding"]);
/** :host（引数なし）で書いてよい性質：見本の箱の大きさと地の色だけ */
const HOST_PROPS = new Set([
  "display",
  "place-items",
  "align-items",
  "justify-items",
  "min-height",
  "height",
  "padding",
  "overflow",
  "container-type",
  "background",
  "background-color",
  "color",
  "font-size",
  "line-height",
]);
/** :host(...) の中に書いてよい属性（サイトが付け外しするもの） */
const HOST_ATTRS = new Set(["data-demo", "data-playing", "data-loop"]);
const COLOR_FUNCS = new Set([
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "color",
]);
const NEUTRAL_WORDS = new Set([
  "transparent",
  "currentcolor",
  "black",
  "white",
  "gray",
  "grey",
  "silver",
  "dimgray",
  "dimgrey",
  "darkgray",
  "darkgrey",
  "lightgray",
  "lightgrey",
  "gainsboro",
  "whitesmoke",
]);

function isGrayHex(hex: string): boolean {
  const h = hex.length <= 4 ? [...hex].map((x) => x + x).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => h.slice(i, i + 2).toLowerCase());
  return r === g && g === b;
}
function isGrayFunc(fn: csstree.FunctionNode): boolean {
  const name = fn.name.toLowerCase();
  const nums: number[] = [];
  let usesVar = false;
  fn.children.forEach((c) => {
    if (c.type === "Number") nums.push(Number(c.value));
    else if (c.type === "Percentage") nums.push(Number(c.value));
    else if (c.type === "Function") usesVar = true;
  });
  if (usesVar) return false;
  if (name === "rgb" || name === "rgba")
    return nums.length >= 3 && nums[0] === nums[1] && nums[1] === nums[2];
  // hsl・hwb・lab・lch・oklab・oklch：彩度（chroma）にあたる値が 0 なら無彩色
  if (name === "hsl" || name === "hsla") return nums[1] === 0;
  if (name === "lch" || name === "oklch") return nums[1] === 0;
  if (name === "lab" || name === "oklab") return nums[1] === 0 && nums[2] === 0;
  return false;
}

const namedColors: Set<string> = (() => {
  // css-tree の文法表から CSS の色の名前を取る（自前で一覧を持たない）
  const syntax = (csstree.lexer as unknown as { types: Record<string, { syntax: unknown }> }).types[
    "named-color"
  ];
  const words = new Set<string>();
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; name?: string; terms?: unknown[]; term?: unknown };
    if (n.type === "Keyword" && n.name) words.add(n.name.toLowerCase());
    for (const t of n.terms ?? []) visit(t);
    if (n.term) visit(n.term);
  };
  visit(syntax?.syntax);
  return words;
})();

function checkTree(ast: csstree.CssNode, where: "sheet" | "inline"): Violation[] {
  const out: Violation[] = [];
  const fnStack: string[] = [];
  let hostRule = false;
  csstree.walk(ast, {
    enter(node: csstree.CssNode) {
      switch (node.type) {
        case "Atrule": {
          const name = node.name.toLowerCase();
          if (!AT_RULES.has(name) && !name.endsWith("keyframes"))
            out.push({ rule: "css-atrule", message: `@${name} は使えない` });
          break;
        }
        case "Url":
          out.push({ rule: "css-url", message: "url() で外のものを読めない" });
          break;
        case "Function": {
          const name = node.name.toLowerCase();
          if (BAD_FUNCS.has(name))
            out.push({ rule: "css-function", message: `${name}() は使えない` });
          if (COLOR_FUNCS.has(name) && !fnStack.includes("var") && !isGrayFunc(node))
            out.push({
              rule: "css-color",
              message: `色 ${csstree.generate(node)} は var(--…) から読む（無彩色だけ直接書ける）`,
            });
          fnStack.push(name);
          break;
        }
        case "Hash":
          if (!fnStack.includes("var") && !isGrayHex(node.value))
            out.push({
              rule: "css-color",
              message: `色 #${node.value} は var(--…) から読む（無彩色だけ直接書ける）`,
            });
          break;
        case "Identifier": {
          const v = node.name.toLowerCase();
          if (namedColors.has(v) && !NEUTRAL_WORDS.has(v) && !fnStack.includes("var"))
            out.push({ rule: "css-color", message: `色の名前 ${v} は使わない` });
          break;
        }
        case "Declaration": {
          const p = node.property.toLowerCase();
          if (BAD_PROPS.has(p)) out.push({ rule: "css-property", message: `${p} は使えない` });
          if (p === "position" && /fixed/i.test(csstree.generate(node.value)))
            out.push({
              rule: "css-escape",
              message: "position: fixed は使えない（見本の枠の外に出る）",
            });
          if (hostRule && !p.startsWith("--") && !HOST_PROPS.has(p))
            out.push({ rule: "css-host", message: `:host では ${p} を指定できない` });
          if (where === "inline" && p.startsWith("--") === false && /expression/i.test(p))
            out.push({ rule: "css-function", message: "expression は使えない" });
          break;
        }
        case "Rule": {
          const sel = csstree.generate(node.prelude);
          hostRule = /(^|,)\s*:host\s*(,|$)/.test(sel);
          break;
        }
        case "PseudoClassSelector": {
          const name = node.name.toLowerCase();
          if (name === "host-context")
            out.push({ rule: "css-host", message: ":host-context は使えない" });
          if (name === "host" && node.children) {
            const arg = node.children
              .toArray()
              .map((c) => csstree.generate(c))
              .join("");
            const m = /^\[([\w-]+)(?:[~|^$*]?=[^\]]*)?\]$/.exec(arg);
            if (!m?.[1] || !HOST_ATTRS.has(m[1]))
              out.push({
                rule: "css-host",
                message: `:host(${arg}) は使えない（data-demo・data-playing・data-loop だけ）`,
              });
          }
          if (name === "root")
            out.push({ rule: "css-global", message: ":root は使わない（見本の中で閉じる）" });
          break;
        }
        case "PseudoElementSelector": {
          const name = node.name.toLowerCase();
          if (name === "part" || name === "slotted")
            out.push({ rule: "css-host", message: `::${name} は使えない` });
          break;
        }
        case "TypeSelector": {
          const name = node.name.toLowerCase();
          if (name === "html" || name === "body")
            out.push({ rule: "css-global", message: `${name} は使わない（見本の中で閉じる）` });
          break;
        }
      }
    },
    leave(node: csstree.CssNode) {
      if (node.type === "Function") fnStack.pop();
      if (node.type === "Rule") hostRule = false;
    },
  });
  return out;
}

function parseOrFail(
  css: string,
  context: "stylesheet" | "declarationList",
): csstree.CssNode | Violation {
  let failed = "";
  const ast = csstree.parse(css, {
    context,
    onParseError: (e) => {
      failed ||= e.message;
    },
  });
  if (failed) return { rule: "css-parse", message: `CSS を読めない：${failed}` };
  return ast;
}

export function checkCss(css: string): Violation[] {
  // コメントの中に閉じタグなどを隠す手を防ぐため、</style> などは文字列のまま禁止
  if (/<\/?style|<script/i.test(css))
    return [{ rule: "css-html", message: "CSS に HTML のタグは書けない" }];
  const ast = parseOrFail(css, "stylesheet");
  return "rule" in ast ? [ast] : checkTree(ast, "sheet");
}

export function checkDeclarations(style: string): Violation[] {
  const ast = parseOrFail(style, "declarationList");
  return "rule" in ast ? [ast] : checkTree(ast, "inline");
}

/** 見本1件の検査 */
export function checkSample(html: string, css: string): Violation[] {
  return [...checkHtml(html), ...checkCss(css)];
}
