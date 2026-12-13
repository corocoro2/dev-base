import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { stripDemo } from "../../src/lib/code";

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

  const c = catalog();
  it.each(c.items.filter((i) => i.css).map((i) => [i.id, i] as const))(
    "%s の持ち帰るコードに実演用の指定が残らず、かっこの数が合う",
    (_, item) => {
      const out = stripDemo(item.css);
      expect(out).not.toContain("data-demo");
      expect(out.split("{").length).toBe(out.split("}").length);
    },
  );
});
