import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { formatHtml, pieces, stripDemo } from "../../src/lib/code";

describe("持ち帰るコード", () => {
  it("実演用のセレクタだけを外す", () => {
    const css = ".a { color: red; }\n.a:hover,\n:host([data-demo]) .a { color: blue; }";
    expect(stripDemo(css)).toBe(".a { color: red; }\n.a:hover { color: blue; }");
  });
  it("実演用だけの規則は消す", () => {
    expect(stripDemo(".a{x:1}\n:host([data-demo]) .a{y:2}")).toBe(".a {x:1}");
  });
  it("@keyframes の中身は変えない", () => {
    const css = "@keyframes r { to { transform: rotate(1turn); } }";
    expect(stripDemo(css)).toBe(css);
  });
  it("関数の中のカンマで切らない", () => {
    expect(stripDemo(".a:has(b, c) { x: 1 }")).toBe(".a:has(b, c) { x: 1 }");
  });

  it("HTML はブロック要素ごとに改行して字下げし、文の途中には空白を足さない", () => {
    const html =
      '<section class="s"><h2>お知らせ</h2><ul><li><a href="#sample"><time>12月20日</time><b>年末年始の営業について</b>を見る</a></li></ul></section>';
    expect(formatHtml(html)).toBe(
      [
        '<section class="s">',
        "  <h2>お知らせ</h2>",
        "  <ul>",
        '    <li><a href="#sample"><time>12月20日</time><b>年末年始の営業について</b>を見る</a></li>',
        "  </ul>",
        "</section>",
      ].join("\n"),
    );
  });
  it("短いもの・整形済みの文はそのまま", () => {
    expect(formatHtml("<p>短い<br>文</p>")).toBe("<p>短い<br>文</p>");
    expect(formatHtml("<div><pre>a\n  b</pre></div>")).toContain("<pre>a\n  b</pre>");
  });

  it("色分け：HTML は要素名・属性名・値に、CSS はセレクタ・プロパティ・値に分ける", () => {
    expect(pieces('<a href="#x">a > b</a>', "html")).toEqual([
      ["t", "<a"],
      ["", " "],
      ["a", "href"],
      ["", "="],
      ["s", '"#x"'],
      ["t", ">"],
      ["", "a > b"],
      ["t", "</a>"],
    ]);
    expect(pieces('.a:hover{content:"{;";color:red}/*x*/', "css")).toEqual([
      ["t", ".a:hover"],
      ["", "{"],
      ["a", "content"],
      ["", ":"],
      ["s", '"{;"'],
      ["", ";"],
      ["a", "color"],
      ["", ":"],
      ["s", "red"],
      ["", "}"],
      ["c", "/*x*/"],
    ]);
  });

  const c = catalog();
  it("色を付けても、どの見本のコードも1文字も変わらない", () => {
    for (const i of c.items) {
      const h = formatHtml(i.html);
      const s = stripDemo(i.css);
      const join = (x: string, l: "html" | "css") =>
        pieces(x, l)
          .map((p) => p[1])
          .join("");
      expect(join(h, "html"), i.id).toBe(h);
      expect(join(s, "css"), i.id).toBe(s);
    }
  });
  it("どの見本も、整えて変わるのは空白だけ", () => {
    const bare = (s: string) => s.replace(/\s+/g, "");
    for (const i of c.items) expect(bare(formatHtml(i.html)), i.id).toBe(bare(i.html));
  });
  it.each(c.items.filter((i) => i.css).map((i) => [i.id, i] as const))(
    "%s の持ち帰るコードに実演用の指定が残らず、かっこの数が合う",
    (_, item) => {
      const out = stripDemo(item.css);
      expect(out).not.toContain("data-demo");
      expect(out.split("{").length).toBe(out.split("}").length);
    },
  );
});
