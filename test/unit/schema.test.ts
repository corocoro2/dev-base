import { describe, expect, it } from "vitest";
import { categorySchema, itemSchema } from "../../src/schema";

const category = {
  id: "color",
  group: "color",
  no: 1,
  name: "カラー",
  reading: "からー",
  definition: "単色の見本。HEX・RGB・OKLCH とコントラスト比",
  media: ["web", "print"],
  renderMode: "swatch",
  targetCount: 24,
};
const item = { id: "c-8c6f5a", no: 1, name: "見本", createdBy: "human", addedAt: "2026-12-11" };

describe("分類のスキーマ", () => {
  it("正しい定義を受け付ける", () => {
    expect(categorySchema.parse(category).autoAdd).toBe(false);
  });
  it.each([
    ["描画方式が6種以外", { renderMode: "carousel" }],
    ["媒体が空", { media: [] }],
    ["ID に大文字", { id: "Color" }],
    ["定義文が長すぎる", { definition: "あ".repeat(81) }],
    ["読みがカタカナ", { reading: "カラー" }],
  ])("%s は拒否", (_, patch) => {
    expect(categorySchema.safeParse({ ...category, ...patch }).success).toBe(false);
  });
});

describe("要素のスキーマ", () => {
  it("最小の要素を受け付ける", () => {
    expect(itemSchema.parse(item).status).toBe("approved");
  });
  it("名前が無い・長すぎるものは拒否", () => {
    expect(itemSchema.safeParse({ ...item, name: undefined }).success).toBe(false);
    expect(itemSchema.safeParse({ ...item, name: "あ".repeat(20) }).success).toBe(false);
  });
  it("知らない項目（雰囲気タグなど）は拒否", () => {
    expect(itemSchema.safeParse({ ...item, tags: { warm: 1 } }).success).toBe(false);
  });
  it("CMYK は変換条件なしでは拒否", () => {
    expect(itemSchema.safeParse({ ...item, print: { cmyk: [0, 50, 80, 10] } }).success).toBe(false);
  });
  it("フォントのライセンスは全項目が必須", () => {
    expect(itemSchema.safeParse({ ...item, font: { license: "OFL-1.1" } }).success).toBe(false);
  });
});
