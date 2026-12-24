import { describe, expect, it } from "vitest";
import { catalog } from "../../src/lib/catalog";
import { isWords, matches, normalizeText, visibleText } from "../../src/lib/search";
import { nearWords, scoreOf, withoutTail } from "../../src/lib/search-rank";

describe("言葉で探す", () => {
  it("全角半角・大文字小文字・カタカナとひらがなをそろえる", () => {
    expect(normalizeText("ボタン　ＡＢＣ")).toBe("ぼたん abc");
    expect(normalizeText("  ダーク\nモード ")).toBe("だく もど");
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

  it("のばす音の有無と語尾の違いを吸収する", () => {
    expect(normalizeText("スライダー")).toBe(normalizeText("スライダ"));
    expect(withoutTail("モーダルウィンドウ")).toBe(normalizeText("モーダル"));
    expect(withoutTail("パンくずリスト")).toBe(normalizeText("パンくず"));
  });

  it("名前とぴったり同じものを、一部が同じものより上にする", () => {
    expect(scoreOf("ぱん|べかり", "パン")).toBe(3);
    expect(scoreOf("ぱんくず", "パン")).toBe(2);
    expect(scoreOf("すし", "パン")).toBe(1);
  });

  it("近い言葉を出す", () => {
    expect(nearWords(["トースト", "モーダル", "タブ"], "トーストー通知")[0]).toBe("トースト");
    expect(nearWords(["トースト"], "ぬぬぬ")).toEqual([]);
  });

  it("名前や呼び名が、同じ見本の中で重なっていない", () => {
    for (const i of catalog().items) {
      const all = [i.name, ...i.aliases];
      expect(new Set(all).size, i.id).toBe(all.length);
    }
  });
});
