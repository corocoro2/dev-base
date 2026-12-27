import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { contrast } from "../../src/lib/color/wcag";
import { EXAMPLES, exampleHash, examplePicks, loadExample } from "../../src/lib/examples";
import { partHtml } from "../../src/lib/preview";
import { DEFAULT_PICK, decodeShare } from "../../src/lib/share";

const c = catalog();

describe("完成例", () => {
  it("番号も色の組も重ならない", () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
    expect(new Set(EXAMPLES.map((e) => e.scheme)).size).toBe(EXAMPLES.length);
  });
  it.each(EXAMPLES.map((e) => [e.id, e] as const))(
    "%s：使う見本がすべてあり、文字が読める色になる",
    (_, e) => {
      const ex = loadExample(c, e);
      expect(ex.parts).toHaveLength(e.blocks.length + 2);
      expect(contrast(ex.colors.ink, ex.colors.bg)).toBeGreaterThanOrEqual(4.5);
    },
  );
  it.each(EXAMPLES.map((e) => [e.id, e] as const))(
    "%s：プレビューのリンクを開くと同じ組み合わせに戻る",
    (_, e) => {
      expect(decodeShare(exampleHash(e), DEFAULT_PICK)?.picks).toEqual(examplePicks(e));
    },
  );
  it("ヘッダーの見本の仮の本文は、ページに組むと消える", () => {
    for (const i of c.items.filter((x) => x.category === "header"))
      expect(partHtml(i.html), i.id).not.toContain("ここに本文が入ります");
  });
  it("無い見本を指していたら止める", () => {
    const [first] = EXAMPLES;
    if (!first) throw new Error("完成例がありません");
    expect(() => loadExample(c, { ...first, header: "zz99" })).toThrow("zz99");
  });
});
