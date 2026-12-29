import { expect, test } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { doneWord, rowOrder, sectionFor, TOUCH } from "../../src/lib/live";
import { buildLinks, paperPicks, webPicks } from "../../src/lib/pickup";
import { DEFAULT_PICK, decodeShare } from "../../src/lib/share";

test("その場で終わるボタンだけ、終わったあとの言葉を持つ", () => {
  expect(doneWord("保存する")).toBe("保存しました");
  expect(doneWord("この日程で予約")).toBe("予約しました");
  expect(doneWord("道順を見る")).toBe("");
  expect(doneWord("支払いへ進む")).toBe("");
});

test("リンクの言葉から、同じページにある区画だけを行き先にする", () => {
  expect(sectionFor("料金", ["hr", "prs", "ca"])).toBe("prs");
  expect(sectionFor("お問い合わせ", ["hr", "ft"])).toBe("ft");
  expect(sectionFor("料金", ["hr", "ca"])).toBe("");
  expect(sectionFor("English", ["hr", "prs"])).toBe("");
});

test("表は、数の列は大きさで、ほかは読みで並べ替える", () => {
  expect(rowOrder(["1,240", "960", "1,980"], true)).toEqual([1, 0, 2]);
  expect(rowOrder(["1,240", "960", "1,980"], false)).toEqual([2, 0, 1]);
  expect(rowOrder(["いす", "あかり", "つくえ"], true)).toEqual([1, 0, 2]);
});

test("選んだ見本を、組み立ての枠へ割り当てる。使えない分類は入れない", () => {
  const list = [
    { id: "hr20", cat: "hero" },
    { id: "hr01", cat: "hero" },
    { id: "pal10", cat: "scheme" },
    { id: "bt05", cat: "button" },
  ];
  expect(webPicks(list)).toEqual({ "web-top:hero": "hr20", "web-top:scheme": "pal10" });
  expect(paperPicks([{ id: "ib14", cat: "info-block" }])).toEqual({ "paper:back": "ib14" });
  const { web, paper } = buildLinks(list);
  expect(paper).toBe("");
  expect(web).toMatch(/^build\/\?add#/);
  expect(decodeShare(web.slice(web.indexOf("#")), DEFAULT_PICK)?.picks).toEqual(webPicks(list));
});

test("触り方の1行は、ある分類にだけ付ける", () => {
  const ids = catalog().categories.map((c) => c.id);
  for (const id of Object.keys(TOUCH)) expect(ids).toContain(id);
});

const all = catalog().items;

test("押せる見た目のものは、本物のボタンかリンクで作る", () => {
  const fake = all.filter((i) =>
    /<(span|b|i|div) class="(bt|btn)"|<(span|div) class="nv">/.test(i.html),
  );
  expect(all.length).toBeGreaterThan(2000);
  expect(fake.map((i) => i.id)).toEqual([]);
});

test("開いた質問の中は、空にしない", () => {
  const empty = all.filter((i) => /<\/summary>\s*(<p[^>]*>\s*<\/p>|<\/details>)/.test(i.html));
  expect(empty.map((i) => i.id)).toEqual([]);
});

test("日付に添えた曜日は、2026年か2027年の暦と合う", () => {
  const wrong: string[] = [];
  const re =
    /(1[0-2]|[1-9])(?:月(\d{1,2})日|\/(\d{1,2}))\s*[（( ]?\s*([日月火水木金土])(?=[）) 曜])/g;
  for (const i of all) {
    const text = i.html.replace(/<(style|svg)[\s\S]*?<\/\1>|<[^>]+>/g, " ");
    for (const m of text.matchAll(re)) {
      const ok = [2026, 2027].some(
        (y) =>
          "日月火水木金土"[new Date(y, Number(m[1]) - 1, Number(m[2] ?? m[3])).getDay()] === m[4],
      );
      if (!ok) wrong.push(`${i.id} ${m[0].trim()}`);
    }
  }
  expect(wrong).toEqual([]);
});
