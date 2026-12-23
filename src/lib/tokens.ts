// 数値の見本（token-sample）：分類ごとの「持ち帰る CSS」「並べ替えの軸」「紙の値」を一か所で決める

type Params = Record<string, unknown>;
const n = (p: Params, k: string) => Number(p[k]);
/** 小数の端数を消して書く（0.30000000000000004 を出さない） */
const f = (v: number) => String(Math.round(v * 1000) / 1000);

const SIDE: Record<string, string> = { top: "上", right: "右", bottom: "下", left: "左" };

export interface TokenSpec {
  /** 持ち帰る CSS の宣言 */
  css: (p: Params) => string;
  /** 並べ替えの軸（数値） */
  sort: { label: string; value: (p: Params) => number };
  /** 一覧に並べる値（見出しと値） */
  values: (p: Params) => [string, string][];
}

export const tokenSpecs: Record<string, TokenSpec> = {
  radius: {
    css: (p) => `border-radius: ${radiusValue(p)};`,
    sort: { label: "大きさ", value: (p) => n(p, "web") },
    values: (p) => [
      ["Web", radiusValue(p)],
      ["紙", `${f(n(p, "print"))}mm`],
    ],
  },
  spacing: {
    css: (p) => `gap: ${f(n(p, "web"))}px;`,
    sort: { label: "大きさ", value: (p) => n(p, "web") },
    values: (p) => [
      ["Web", `${f(n(p, "web"))}px`],
      ["紙", `${f(n(p, "print"))}mm`],
    ],
  },
  border: {
    css: (p) =>
      `border${p.side ? `-${String(p.side)}` : ""}: ${f(n(p, "web"))}px ${String(p.style)} currentColor;`,
    sort: { label: "太さ", value: (p) => n(p, "web") },
    values: (p) => [
      ["Web", `${f(n(p, "web"))}px`],
      ["紙", `${f(n(p, "print"))}mm`],
      ["種類", String(p.style)],
      ...(p.side ? ([["辺", SIDE[String(p.side)] ?? ""]] as [string, string][]) : []),
    ],
  },
  shadow: {
    css: (p) => `box-shadow: ${shadowValue(p)};`,
    sort: { label: "ぼかし", value: (p) => n(p, "blur") },
    values: (p) => [
      ["ずれ", `${f(n(p, "x"))}px ${f(n(p, "y"))}px`],
      ["ぼかし", `${f(n(p, "blur"))}px`],
      ["広がり", `${f(n(p, "spread"))}px`],
      ["濃さ", `${Math.round(n(p, "alpha") * 100)}%`],
      ...(p.inset === true ? ([["向き", "内側"]] as [string, string][]) : []),
      ...(Array.isArray(p.more)
        ? ([["重ね", `${p.more.length + 1}枚`]] as [string, string][])
        : []),
    ],
  },
  "type-scale": {
    css: (p) => `font-size: ${f(n(p, "web"))}px;\nline-height: ${f(n(p, "lineHeight"))};`,
    sort: { label: "大きさ", value: (p) => n(p, "web") },
    values: (p) => [
      ["Web", `${f(n(p, "web"))}px`],
      ["行送り", f(n(p, "lineHeight"))],
      ["紙", `${f(n(p, "print"))}pt`],
    ],
  },
};

/** 角丸の値。角ごとに違うときは 左上・右上・右下・左下 の順 */
export function radiusValue(p: Params): string {
  const c = Array.isArray(p.corners) ? (p.corners as number[]) : [n(p, "web")];
  return c.map((v) => `${f(v)}px`).join(" ");
}

/** 影を1枚ずつに分ける（重ねた影は more に続く） */
export function shadowLayers(p: Params): Params[] {
  return [p, ...(Array.isArray(p.more) ? (p.more as Params[]) : [])];
}

export function shadowValue(p: Params): string {
  return shadowLayers(p)
    .map((l) => {
      const inset = l.inset === true ? "inset " : "";
      return `${inset}${f(n(l, "x"))}px ${f(n(l, "y"))}px ${f(n(l, "blur"))}px ${f(n(l, "spread"))}px rgb(0 0 0 / ${f(n(l, "alpha"))})`;
    })
    .join(", ");
}
