import { describe, expect, it } from "vitest";
import { ALIASES } from "../../src/lib/aliases";
import { catalog } from "../../src/lib/catalog";
import { isWords, matches, normalizeText, visibleText } from "../../src/lib/search";

describe("言葉で探す", () => {
  it("全角半角・大文字小文字・カタカナとひらがなをそろえる", () => {
    expect(normalizeText("ボタン　ＡＢＣ")).toBe("ぼたん abc");
    expect(normalizeText("  ダーク\nモード ")).toBe("だーく もーど");
  });

  it("画面の文字と読み上げの名前を取り出す", () => {
    const t = visibleText(
      '<style>.a{}</style><button aria-label="追加" class="x">保存&amp;送信</button><input placeholder="山田">',
    );
    expect(t).toContain("保存&送信");
    expect(t).toContain("追加");
    expect(t).toContain("山田");
    expect(t).not.toContain("class");
    expect(t).not.toContain(".a{}");
  });

  it("空白で区切った言葉がすべて含まれるときだけ合う", () => {
    const h = normalizeText("ボタン 押して操作を実行する部品 保存する");
    expect(matches(h, "ボタン")).toBe(true);
    expect(matches(h, "ぼたん　保存")).toBe(true);
    expect(matches(h, "ボタン 削除")).toBe(false);
    expect(matches(h, "  ")).toBe(false);
  });

  it("番号か言葉かを見分ける", () => {
    expect(isWords("07-03-05")).toBe(false);
    expect(isWords("０７０３０５")).toBe(false);
    expect(isWords("7 3")).toBe(false);
    expect(isWords("ボタン")).toBe(true);
    expect(isWords("dark")).toBe(true);
  });

  it("別の呼び名は、実在する分類にだけ付いている", () => {
    const ids = new Set(catalog().categories.map((c) => c.id));
    expect(Object.keys(ALIASES).filter((id) => !ids.has(id))).toEqual([]);
  });
});
