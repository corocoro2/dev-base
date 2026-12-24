// 言葉で探すページだけで使う：合い方の点数、語尾の違い、近い言葉（ほかのページの JS を軽く保つため search.ts と分ける）
import { normalizeText } from "./search";

/** 言葉の合い方：名前や呼び名とぴったり同じ 3、その一部 2、用途や文字など 1。複数の言葉は足す */
export function scoreOf(names: string, query: string): number {
  const list = names.split("|");
  return normalizeText(query)
    .split(" ")
    .filter(Boolean)
    .reduce((n, t) => n + (list.includes(t) ? 3 : names.includes(t) ? 2 : 1), 0);
}

/** 見つからないときに外してみる語尾（モーダルウィンドウ → モーダル、パンくずリスト → パンくず） */
const TAILS =
  /(りすと|うぃんどう|ぼたん|めにゅ|えりあ|でざいん|ぱつ|あにめしょん|えふぇくと|体|欄|画面|風|用|例)$/;
export function withoutTail(query: string): string {
  return normalizeText(query)
    .split(" ")
    .map((t) => {
      const s = t.replace(TAILS, "");
      return s.length >= 2 ? s : t;
    })
    .join(" ");
}

/** 近い言葉：2文字ずつの重なりが多い順。0件のときの案内に使う */
export function nearWords(words: readonly string[], query: string, max = 5): string[] {
  const grams = (s: string) => {
    const t = normalizeText(s);
    return new Set(t.length < 2 ? [t] : [...t].slice(1).map((c, i) => (t[i] ?? "") + c));
  };
  const q = grams(query);
  return [...new Set(words)]
    .map((w) => {
      const g = grams(w);
      const same = [...g].filter((x) => q.has(x)).length;
      return { w, n: (2 * same) / (g.size + q.size) };
    })
    .filter((x) => x.n >= 0.25)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map((x) => x.w);
}
