import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { sourceOf } from "../../src/lib/sources";

const c = catalog();
describe("分類の解説", () => {
  it.each(c.categories.map((x) => [x.id, x] as const))(
    "%s に解説があり、値に出典がある",
    (_, cat) => {
      const g = cat.guide;
      expect(g, "解説の無い分類は出さない").toBeDefined();
      for (const v of g?.values ?? []) {
        const s = sourceOf(v.source);
        expect(s.label.length).toBeGreaterThan(0);
        if (v.source !== "own") expect(s.href).toMatch(/^https:/);
      }
      if (g?.keys?.source) expect(sourceOf(g.keys.source).href).toMatch(/^https:/);
    },
  );
  it("使わない時は、代わりの分類か理由のどちらかを示す", () => {
    const bad = c.categories.flatMap((x) =>
      (x.guide?.avoid ?? []).filter((a) => !a.to && !a.note).map((a) => `${x.id}: ${a.when}`),
    );
    expect(bad).toEqual([]);
  });
});
