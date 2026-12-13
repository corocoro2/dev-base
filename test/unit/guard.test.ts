import { describe, expect, it } from "vitest";
import { checkCss, checkHtml, checkSample } from "../../src/lib/guard";

// 悪意のあるサンプル集（要件 §10.4）：どれも検査で止まること
const BAD_HTML: [string, string][] = [
  ["<script>alert(1)</script>", "html-element"],
  ["<SCRIPT>alert(1)</SCRIPT>", "html-element"],
  ['<svg><script href="x.js"></script></svg>', "html-element"],
  ['<img src="x" onerror="alert(1)">', "html-element"],
  ['<div onclick="alert(1)">x</div>', "html-event"],
  ['<div OnMouseOver="alert(1)">x</div>', "html-event"],
  ['<a href="javascript:alert(1)">x</a>', "html-scheme"],
  ['<a href=" JaVaScRiPt:alert(1)">x</a>', "html-scheme"],
  ['<a href="https://example.com/">x</a>', "html-href"],
  ['<a href="//example.com/">x</a>', "html-href"],
  ['<a href="/admin">x</a>', "html-href"],
  ['<svg><a xlink:href="javascript:alert(1)">x</a></svg>', "html-attr"],
  ['<svg><use href="sprite.svg#a"></use></svg>', "html-element"],
  ["<svg><foreignObject><div>x</div></foreignObject></svg>", "html-element"],
  ['<iframe srcdoc="<script>alert(1)</script>"></iframe>', "html-element"],
  ["<style>body{display:none}</style>", "html-element"],
  ['<link rel="stylesheet" href="https://example.com/x.css">', "html-element"],
  ['<meta http-equiv="refresh" content="0;url=https://example.com">', "html-element"],
  ['<base href="https://example.com/">', "html-element"],
  ['<object data="x.swf"></object>', "html-element"],
  ['<embed src="x.swf">', "html-element"],
  ['<form action="https://example.com"><button>x</button></form>', "html-element"],
  ['<button formaction="https://example.com">x</button>', "html-attr"],
  ["<template><script>alert(1)</script></template>", "html-element"],
  ["<math><mi>x</mi></math>", "html-element"],
  ['<video src="x.mp4"></video>', "html-element"],
  ['<div srcset="x.png 1x">x</div>', "html-attr"],
  ['<div tabindex="5">x</div>', "html-tabindex"],
  ['<div style="background:url(https://example.com/t.png)">x</div>', "css-url"],
  ['<div style="color:red">x</div>', "css-color"],
  ['<div style="position:fixed;inset:0">x</div>', "css-escape"],
];
const BAD_CSS: [string, string][] = [
  ["@import url(https://example.com/x.css);", "css-atrule"],
  ['@import "x.css";', "css-atrule"],
  ['@font-face{font-family:x;src:url("https://example.com/x.woff2")}', "css-atrule"],
  ["@namespace svg url(http://www.w3.org/2000/svg);", "css-atrule"],
  ["@page{margin:0}", "css-atrule"],
  ["@property --x{syntax:'<color>';inherits:false;initial-value:red}", "css-atrule"],
  [".a{background:url(https://example.com/t.png)}", "css-url"],
  ['.a{background:url("data:image/svg+xml,<svg></svg>")}', "css-url"],
  // 文字を逃がした url( は読めない CSS として止まる
  [".a{background:\\75 rl(https://example.com/t.png)}", "css-parse"],
  ['.a{background:image-set("x.png" 1x)}', "css-function"],
  [".a{width:expression(alert(1))}", "css-function"],
  [".a{behavior:url(x.htc)}", "css-property"],
  [".a{-moz-binding:url(x.xml#a)}", "css-property"],
  [".a{position:fixed;inset:0}", "css-escape"],
  [".a{position:FIXED}", "css-escape"],
  [":host{position:absolute;width:100vw}", "css-host"],
  [":host(.dark){color:white}", "css-host"],
  [":host-context(body){color:white}", "css-host"],
  ["::part(x){color:white}", "css-host"],
  ["::slotted(*){color:white}", "css-host"],
  ["html{display:none}", "css-global"],
  ["body{display:none}", "css-global"],
  [":root{--dc-main:#000}", "css-global"],
  [".a{color:red}", "css-color"],
  [".a{color:#e00}", "css-color"],
  [".a{color:#ff000080}", "css-color"],
  [".a{color:rgb(255 0 0)}", "css-color"],
  [".a{color:rgba(10,20,30,.5)}", "css-color"],
  [".a{color:hsl(0 100% 50%)}", "css-color"],
  [".a{color:oklch(0.6 0.2 30)}", "css-color"],
  [".a{background:linear-gradient(#f00,#00f)}", "css-color"],
  [".a{color:color-mix(in oklab, rebeccapurple, white)}", "css-color"],
  ["/* </style><script>alert(1)</script> */ .a{}", "css-html"],
];

describe("許可リスト検査：悪意のあるサンプル集", () => {
  for (const [html, rule] of BAD_HTML)
    it(`HTML を止める：${html.slice(0, 60)}`, () => {
      expect(checkHtml(html).map((v) => v.rule)).toContain(rule);
    });
  for (const [css, rule] of BAD_CSS)
    it(`CSS を止める：${css.slice(0, 60)}`, () => {
      expect(checkCss(css).map((v) => v.rule)).toContain(rule);
    });
});

describe("許可リスト検査：ふつうの見本は通る", () => {
  it("部品・SVG・ARIA・data 属性・ページ内リンク", () => {
    const html =
      '<nav aria-label="x"><a href="#sample" aria-current="page">a</a></nav>' +
      '<button type="button" class="b" data-x="1">b</button>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M0 0h24" stroke="currentColor" stroke-width="2"/></svg>' +
      '<section data-scroller tabindex="0" aria-label="y"><p style="--i:2;left:10%">c</p></section>';
    expect(checkHtml(html)).toEqual([]);
  });
  it("色は変数の予備と無彩色だけ。:host の決めた形と @keyframes", () => {
    const css = `
      :host { display: grid; place-items: center; padding: 16px; background: var(--dc-surface, #fff); }
      :host([data-demo]) .b { transform: scale(0.98); }
      .b { color: var(--dc-on-main, #ffffff); background: var(--dc-main, #1f3a5f);
           box-shadow: 0 2px 6px rgb(0 0 0 / 0.12), 0 0 0 1px #0002;
           border: 1px solid color-mix(in oklab, var(--dc-ink, #22252b) 20%, transparent); }
      .q { background: #fff repeating-conic-gradient(#111 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
      @keyframes k { from { opacity: 0 } to { opacity: 1 } }
      @media (prefers-reduced-motion: reduce) { .b { animation: none } }`;
    expect(checkCss(css)).toEqual([]);
  });
  it("見本1件をまとめて検査する", () => {
    expect(checkSample("<p>x</p>", ".a{color:var(--dc-ink, #22252b)}")).toEqual([]);
    expect(checkSample("<p onclick=x>x</p>", ".a{color:red}").map((v) => v.rule)).toEqual([
      "html-event",
      "css-color",
    ]);
  });
});
