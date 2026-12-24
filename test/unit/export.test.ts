import { describe, expect, it } from "vitest";
import { contrast, mixOklab, rgb255 } from "../../src/lib/color/wcag";
import { buildModel, type ExportData, pairChecks, verdictOf } from "../../src/lib/export/model";
import {
  docToMarkdown,
  toAiPrompt,
  toDoc,
  toPrintCsv,
  toTokensCss,
  toTokensJson,
} from "../../src/lib/export/outputs";
import { tokenOut } from "../../src/lib/export/tokenvars";
import { TEMPLATES } from "../../src/lib/preview";

const font = {
  license: "SIL Open Font License 1.1",
  source: "https://github.com/google/fonts",
  web: "yes",
  print: "yes",
  pdfEmbed: "yes",
  logo: "yes",
  outline: "yes",
  goods: "yes",
  redistribute: "conditional",
};
const data: ExportData = {
  items: {
    c1: { no: "01-01-01", category: "color", hex: "#faf7f2" },
    c2: { no: "01-01-02", category: "color", hex: "#111111" },
    c3: { no: "01-01-03", category: "color", hex: "#1f3a5f" },
    c4: { no: "01-01-04", category: "color", hex: "#e0d000" },
    f1: {
      no: "02-01-01",
      category: "font",
      family: "Noto Sans JP",
      typeface: "ゴシック",
      weights: [400, 700],
      font,
    },
    r1: { no: "03-02-01", category: "radius", params: { web: 12, print: 3 } },
    r2: { no: "03-02-02", category: "radius", params: { web: 4, print: 1 } },
    t1: { no: "02-02-01", category: "type-scale", params: { web: 16, lineHeight: 1.75, print: 9 } },
    b1: { no: "04-01-01", category: "button", css: ".b{}", html: "<button>b</button>" },
  },
  firstOf: { button: "b1", header: "h0" },
  catNames: { color: "カラー", radius: "角丸", "type-scale": "文字サイズと行間", button: "ボタン" },
  templates: TEMPLATES,
};
const favorites = ["c1", "c2", "c3", "c4", "f1", "r1", "r2", "t1", "b1", "zz"];
const index = new Map(
  favorites
    .filter((x) => x !== "zz")
    .map((id) => [id, { no: data.items[id]?.no ?? "", name: "見本", cat: "x", href: `/x/${id}/` }]),
);
const model = (media: "web" | "print") =>
  buildModel(data, { media, favorites, picks: {} }, index, {
    date: "2026-12-13",
    shareUrl: "https://example.test/#v=1",
  });

describe("oklab の混色", () => {
  it("端は元の色、中間は明るさの間", () => {
    expect(mixOklab("#1f3a5f", 1, "#ffffff")).toBe("#1f3a5f");
    expect(mixOklab("#1f3a5f", 0, "#ffffff")).toBe("#ffffff");
    const m = mixOklab("#000000", 0.5, "#ffffff");
    const [r, g, b] = rgb255(m);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(r).toBeGreaterThan(90);
    expect(r).toBeLessThan(140);
  });
});

describe("書き出しの元の形", () => {
  const m = model("web");
  it("色はお気に入りから当て、足りない色は自動で補う", () => {
    const byRole = Object.fromEntries(m.colors.map((c) => [c.role, c]));
    expect(byRole.bg).toMatchObject({ hex: "#faf7f2", no: "01-01-01", origin: "favorite" });
    expect(byRole.ink).toMatchObject({ hex: "#111111", origin: "favorite" });
    expect(byRole.onMain?.origin).toBe("auto");
    expect(byRole.soft?.origin).toBe("auto");
  });
  it("組み合わせの判定は WCAG の基準どおり", () => {
    expect(verdictOf(4.5)).toBe("text");
    expect(verdictOf(3)).toBe("large");
    expect(verdictOf(2.99)).toBe("no");
    for (const c of m.checks) {
      const fg = m.colors.find((x) => x.role === c.fg)?.hex ?? "";
      const bg = m.colors.find((x) => x.role === c.bg)?.hex ?? "";
      expect(c.ratio).toBeCloseTo(contrast(fg, bg), 6);
    }
    expect(
      pairChecks({
        bg: "#fff",
        ink: "#000",
        main: "#000",
        onMain: "#fff",
        accent: "#ff0",
        soft: "#fff",
        line: "#ccc",
        mute: "#555",
      }).find((c) => c.fg === "accent")?.verdict,
    ).toBe("no");
  });
  it("数値は分類ごとに小さい順で番号を振る", () => {
    const radius = m.tokens.filter((t) => t.category === "radius");
    expect(radius.map((t) => t.css[0])).toEqual([
      ["--radius-1", "4px"],
      ["--radius-2", "12px"],
    ]);
  });
  it("知らない見本は参考の一覧に入れない", () => {
    expect(m.refs.map((r) => r.id)).not.toContain("zz");
  });
  it("紙のときだけ紙の仕様が付く", () => {
    expect(m.print).toBeUndefined();
    expect(model("print").print).toEqual({ width: 210, height: 297, bleed: 3, safe: 5 });
  });
});

describe("書き出す中身", () => {
  it("tokens.css は見本の --dc-* に対応し、CSS として閉じている", () => {
    const css = toTokensCss(model("web"));
    expect(css).toContain("--color-bg: #faf7f2;");
    expect(css).toContain("--dc-surface: var(--color-bg);");
    expect(css).toContain('--font-body: "Noto Sans JP", sans-serif;');
    expect(css).toContain("--text-1-leading: 1.75;");
    expect(css.split("{").length).toBe(css.split("}").length);
    expect(css).not.toMatch(/@import|url\(/);
  });
  it("tokens.json は DTCG の形で、紙の値は print に入る", () => {
    const web = JSON.parse(toTokensJson(model("web")));
    expect(web.color.bg.$type).toBe("color");
    expect(web.color.bg.$value.hex).toBe("#faf7f2");
    expect(web.radius["1"].$value).toEqual({ value: 4, unit: "px" });
    expect(web.print).toBeUndefined();
    const print = JSON.parse(toTokensJson(model("print")));
    expect(print.print.paper.width.$value).toBe(210);
    expect(print.print["radius-2"].$value).toBe(3);
  });
  it("定義書の Markdown に、避ける組み合わせとライセンスが載る", () => {
    const md = docToMarkdown(toDoc(model("print")));
    expect(md).toMatch(/^# デザイン定義書/);
    expect(md).toContain("SIL Open Font License 1.1");
    expect(md).toContain("入稿用ではありません");
    expect(md).toContain("## 1. 色");
  });
  it("AI 指示文は値と禁止事項を含み、部品の見本を添える", () => {
    const ai = toAiPrompt(model("web"));
    expect(ai).toContain("--color-bg: #faf7f2");
    expect(ai).toContain("prefers-reduced-motion");
    expect(ai).toContain("<button>b</button>");
  });
  it("CSV は BOM 付きで、色の RGB が入る", () => {
    const csv = toPrintCsv(model("print"));
    expect(csv.startsWith("﻿種類,名前,値,R,G,B,補足")).toBe(true);
    expect(csv).toContain("色,背景,#faf7f2,250,247,242,01-01-01");
    expect(csv).toContain("紙,仕上がり,210×297mm");
  });
  it("数値の見本の書き出し方は分類ごとに決まっている", () => {
    expect(tokenOut("border", { web: 1, print: 0.3, style: "solid" })?.css).toEqual([
      ["", "1px solid"],
    ]);
    expect(tokenOut("color", {})).toBeUndefined();
  });
});
