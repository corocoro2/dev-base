import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { EXAMPLES } from "../../src/lib/examples";
import { INDUSTRIES, loadIndustry } from "../../src/lib/industries";

describe("業種の入口", () => {
  it.each(INDUSTRIES.map((x) => [x.name, x] as const))(
    "%s：実在する見本を3件ずつ、重なりなく選んでいる",
    (_, x) => {
      const l = loadIndustry(catalog(), x);
      for (const r of l.rows) expect(r.items).toHaveLength(3);
      const ids = l.rows.flatMap((r) => r.items.map((i) => i.id));
      expect(new Set(ids).size).toBe(ids.length);
      if (x.example) expect(EXAMPLES.map((e) => e.id)).toContain(x.example);
    },
  );
});
