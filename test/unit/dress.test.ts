import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { oklch } from "../../src/lib/color";
import {
  dressPresets,
  dressVars,
  resolveScheme,
  STAGE,
  schemeChecks,
  schemesFromMain,
  spreadPresets,
} from "../../src/lib/dress";

const all = dressPresets(catalog());

describe("着せ替え", () => {
  it("明暗の組とカラーの見本から候補ができる", () => {
    expect(all.pairs.length).toBe(catalog().items.filter((i) => i.category === "dark-mode").length);
    expect(all.singles.length).toBe(catalog().items.filter((i) => i.category === "color").length);
  });

  it("変数は --dc-* だけ、値は light-dark(#hex, #hex)", () => {
    for (const p of [...all.pairs, ...all.singles])
      for (const [k, v] of Object.entries(p.vars)) {
        expect(k).toMatch(/^--dc-[a-z-]+$/);
        expect(v).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
      }
  });

  const schemes = [
    ...catalog()
      .items.filter((i) => i.category === "dark-mode")
      .flatMap((i) => {
        const p = i.params as { light: never; dark: never };
        return [
          [`${i.id} 明`, p.light, STAGE.light],
          [`${i.id} 暗`, p.dark, STAGE.dark],
        ] as const;
      }),
    ...catalog()
      .items.filter((i) => i.category === "color")
      .flatMap((i) => {
        const s = schemesFromMain((i.params as { hex: string }).hex);
        return [
          [`${i.id} 明`, s.light, STAGE.light],
          [`${i.id} 暗`, s.dark, STAGE.dark],
        ] as const;
      }),
  ];
  it.each(schemes)("%s：文字に使う色の組はすべて 4.5 以上", (_, s, stage) => {
    for (const r of schemeChecks(resolveScheme(s, stage), stage))
      expect(r).toBeGreaterThanOrEqual(4.5);
  });

  it("同じ入力なら同じ値", () => {
    const s = schemesFromMain("#3d5afe");
    expect(dressVars(s.light, s.dark)).toEqual(dressVars(s.light, s.dark));
  });
});

describe("着せ替えの短い形", () => {
  it("packed を戻すと vars と同じ", async () => {
    const { unpackDress } = await import("../../src/lib/dress");
    for (const p of [...all.pairs, ...all.singles]) expect(unpackDress(p.packed)).toEqual(p.vars);
  });
  it("形の違う値は読まない", async () => {
    const { unpackDress } = await import("../../src/lib/dress");
    expect(unpackDress("zz")).toBeNull();
    expect(unpackDress("red;x:1")).toBeNull();
  });
});

describe("別の色で見る組", () => {
  it("色相の離れた組を、重ならずに選ぶ", () => {
    const { pairs } = dressPresets(catalog());
    const got = spreadPresets(pairs, 5);
    expect(new Set(got.map((p) => p.id)).size).toBe(5);
    const hues = got.map((p) => oklch(p.chips[2]).h);
    for (const [i, a] of hues.entries())
      for (const b of hues.slice(i + 1)) {
        const d = Math.abs(a - b);
        expect(Math.min(d, 360 - d)).toBeGreaterThan(20);
      }
  });
});
