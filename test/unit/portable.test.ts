import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { portable, rules } from "../../src/lib/code/portable";
import { aiPrompt, takeHome } from "../../src/lib/code/take";

const c = catalog();
const all = c.items
  .filter((i) => i.css && i.html)
  .map((item) => {
    const cat = c.categories.find((x) => x.id === item.category);
    if (!cat) throw new Error(item.category);
    return { item, cat, code: takeHome(item, cat) };
  });

describe("貼り先を壊さない形にする", () => {
  it(":host は外枠に、動きの名前には ID を付ける", () => {
    const { css, html } = portable({
      id: "x1",
      css: ":host { padding: 4px; }\n.a { animation: r 1s infinite, fade 2s; }\n@keyframes r { to { rotate: 1turn; } }\n@keyframes fade { to { opacity: 0; } }",
      html: '<i class="a"></i>',
    });
    expect(css).toContain("animation: dc-x1-r 1s infinite, dc-x1-fade 2s;");
    expect(css).toContain("@keyframes dc-x1-r {");
    expect(css).toMatch(/^\.dc-x1 \{/);
    expect(css).toContain("padding: 4px;");
    expect(css).toContain("prefers-reduced-motion");
    expect(html).toBe('<div class="dc-x1"><i class="a"></i></div>');
  });

  it("どの見本も、外枠の外に効く指定・:host・実演用の指定が残っていない", () => {
    for (const { item, code } of all) {
      expect(code.css, item.id).not.toMatch(/:host|data-demo/);
      for (const r of rules(code.css))
        expect(
          r.head.startsWith(`.dc-${item.id}`) || r.head.startsWith(`@keyframes dc-${item.id}-`),
          `${item.id}: ${r.head}`,
        ).toBe(true);
    }
  });

  it("幅で形が変わる見本は、幅を測る入れ物ごと持ち帰る", () => {
    for (const { item, code } of all)
      if (/@container|\dcqw/.test(item.css))
        expect(code.css, item.id).toContain("container-type: inline-size");
  });

  it("動く見本には、動きを減らす設定の指定が必ず入る", () => {
    for (const { item, code } of all)
      if (code.css.includes("@keyframes"))
        expect(code.css, item.id).toContain("prefers-reduced-motion");
  });

  it("AI への指示文に、番号・名前・変数・コードを入れる場所がある", () => {
    const x = all.find((a) => a.item.id === "tab01");
    if (!x) throw new Error("tab01");
    const t = aiPrompt(x.item, x.cat, "05-05-01", "");
    for (const s of ["05-05-01", x.item.name, "--dc-main", "{1}", "{2}", "{3}"])
      expect(t).toContain(s);
  });
});

describe("同じページに2つ貼っても壊れない", () => {
  it("選択肢の name に番号が付く", () => {
    const { html } = portable({
      id: "xx01",
      css: ".a { color: red; }",
      html: '<label><input type="radio" name="p">あ</label><input type="text" name="q">',
    });
    expect(html).toContain('name="xx01-p"');
    expect(html).toContain('name="q"');
  });
  it("transition だけ止めている見本でも、動きを減らす設定で animation が止まる", () => {
    const { css } = portable({
      id: "xx02",
      css: "@media (prefers-reduced-motion: reduce) { * { transition: none !important; } } .a { animation: r 1s infinite; } @keyframes r { to { rotate: 1turn; } }",
      html: '<i class="a"></i>',
    });
    expect(css).toContain("animation: none !important;");
  });
});
