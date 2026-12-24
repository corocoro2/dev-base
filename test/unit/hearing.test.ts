import { describe, expect, it } from "vitest";
import { loadCatalog } from "../../src/lib/catalog";
import { asks, decodeHearing, encodeHearing, PURPOSES, tally } from "../../src/lib/hearing";

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("ヒアリングの質問データ", () => {
  const cats = new Set(loadCatalog().categories.map((c) => c.id));
  for (const p of PURPOSES) {
    it(`${p.name}：ID が重ならず、条件は前の質問の選択肢を指す`, () => {
      const seen = new Map<string, (typeof p.questions)[number]>();
      for (const q of p.questions) {
        expect(q.id).toMatch(ID);
        expect(seen.has(q.id)).toBe(false);
        expect(p.stages).toContain(q.stage);
        if (q.kind === "items")
          for (const c of q.categories ?? []) expect(cats.has(c), c).toBe(true);
        if (q.kind === "one" || q.kind === "many" || q.kind === "each") {
          const ids = (q.options ?? []).map((x) => x.id);
          expect(ids.length).toBeGreaterThan(1);
          expect(new Set(ids).size).toBe(ids.length);
          for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
        }
        if (q.when) {
          const dep = seen.get(q.when.q);
          expect(dep, `${q.id} の条件`).toBeDefined();
          for (const x of q.when.any) expect(dep?.options?.map((y) => y.id)).toContain(x);
        }
        seen.set(q.id, q);
      }
      // 段の順に並んでいる（戻らない）
      const order = p.questions.map((q) => p.stages.indexOf(q.stage));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });
  }
});

describe("ヒアリングの答え", () => {
  const web = PURPOSES.find((p) => p.id === "web");
  if (!web) throw new Error("web がない");
  const q = (id: string) =>
    web.questions.find((x) => x.id === id) as (typeof web.questions)[number];

  it("条件つきの質問は、その答えのときだけ聞く", () => {
    expect(asks(q("pain"), {})).toBe(false);
    expect(asks(q("pain"), { kind: { s: "d", v: ["renew"] } })).toBe(true);
    expect(asks(q("pricing"), { pages: { s: "d", v: ["price=n"] } })).toBe(false);
    expect(asks(q("pricing"), { pages: { s: "d", v: ["price=y"] } })).toBe(true);
    expect(asks(q("pricing"), { pages: { s: "n" } })).toBe(false);
    expect(asks(q("moves"), { motion: { s: "d", v: ["high"] } })).toBe(true);
  });

  it("数えるのは聞く質問だけ", () => {
    const t = tally(web, { kind: { s: "d", v: ["new"] }, goal: { s: "l" }, who: { s: "n" } });
    expect(t.d).toBe(1);
    expect(t.l).toBe(1);
    expect(t.n).toBe(1);
    const asked = web.questions.filter((x) => asks(x, { kind: { s: "d", v: ["new"] } })).length;
    expect(t.d + t.l + t.n + t.todo).toBe(asked);
  });

  it("URL には自由記述を入れず、戻すと同じ答えになる", () => {
    const answers = {
      kind: { s: "d" as const, v: ["renew"] },
      pain: { s: "d" as const, t: "株式会社サンプル 090-0000-0000" },
      pages: { s: "d" as const, v: ["top=y", "price=n"] },
      color: { s: "d" as const, v: ["c03"] },
      dark: { s: "l" as const },
    };
    const h = encodeHearing("web", answers);
    expect(h).not.toContain("090");
    expect(h).not.toContain(encodeURIComponent("株式会社"));
    expect(h).not.toContain("株式会社");
    const back = decodeHearing(h);
    expect(back?.purpose).toBe("web");
    expect(back?.answers.pages).toEqual({ s: "d", v: ["top=y", "price=n"] });
    expect(back?.answers.pain).toEqual({ s: "d" });
    expect(back?.answers.dark).toEqual({ s: "l" });
    expect(decodeHearing("#v=1&h=nope")).toBeNull();
    expect(decodeHearing("#v=1&h=web&a=x.q.<b>")?.answers).toEqual({});
  });
});

it("「まず」で聞く質問は6問で、ほかの答えがなくても出る", () => {
  for (const p of PURPOSES) {
    const first = p.questions.filter((q) => q.first);
    expect(first.length, p.id).toBe(6);
    expect(first.filter((q) => q.when).map((q) => q.id)).toEqual([]);
  }
});
