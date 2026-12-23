// 数値の見本を「書き出す値」にする：CSS 変数、W3C Design Tokens（DTCG 2025.10）、紙の値
// 値の形は src/lib/tokens.ts と同じ params を読む
import { radiusValue, shadowLayers, shadowValue } from "../tokens";

type Params = Record<string, unknown>;
const n = (p: Params, k: string) => Number(p[k]);
const f = (v: number) => Math.round(v * 1000) / 1000;

export interface TokenOut {
  /** CSS 変数名の頭（--radius-1 の radius） */
  prefix: string;
  /** 並べる順（小さい→大きい） */
  sort: number;
  /** CSS 変数：名前の後ろに付ける語と値 */
  css: [string, string][];
  /** DTCG のトークン：名前の後ろに付ける語と中身 */
  dtcg: [string, Record<string, unknown>][];
  /** 紙で使う値（名前の後ろに付ける語・値・単位） */
  print: [string, number, string][];
}

const px = (v: number) => ({ value: f(v), unit: "px" });

export const TOKEN_CATEGORIES = ["spacing", "radius", "border", "shadow", "type-scale"] as const;

export function tokenOut(category: string, p: Params): TokenOut | undefined {
  switch (category) {
    case "radius":
    case "spacing":
      return {
        prefix: category === "radius" ? "radius" : "space",
        sort: n(p, "web"),
        css: [["", category === "radius" ? radiusValue(p) : `${f(n(p, "web"))}px`]],
        // DTCG の寸法は1つの値だけなので、角ごとに違うときは4つに分ける
        dtcg: Array.isArray(p.corners)
          ? ["-tl", "-tr", "-br", "-bl"].map((k, i) => [
              k,
              { $type: "dimension", $value: px(Number((p.corners as number[])[i])) },
            ])
          : [["", { $type: "dimension", $value: px(n(p, "web")) }]],
        print: [["", f(n(p, "print")), "mm"]],
      };
    case "border":
      return {
        prefix: "border",
        sort: n(p, "web"),
        css: [["", `${f(n(p, "web"))}px ${String(p.style)}`]],
        dtcg: [
          [
            "",
            {
              $type: "border",
              $value: { color: "{color.line}", width: px(n(p, "web")), style: String(p.style) },
            },
          ],
        ],
        print: [["", f(n(p, "print")), "mm"]],
      };
    case "shadow": {
      const layers = shadowLayers(p).map((l) => ({
        color: { colorSpace: "srgb", components: [0, 0, 0], alpha: f(n(l, "alpha")) },
        offsetX: px(n(l, "x")),
        offsetY: px(n(l, "y")),
        blur: px(n(l, "blur")),
        spread: px(n(l, "spread")),
        inset: l.inset === true,
      }));
      return {
        prefix: "shadow",
        sort: n(p, "blur"),
        css: [["", shadowValue(p)]],
        dtcg: [["", { $type: "shadow", $value: layers.length > 1 ? layers : layers[0] }]],
        print: [],
      };
    }
    case "type-scale":
      return {
        prefix: "text",
        sort: n(p, "web"),
        css: [
          ["-size", `${f(n(p, "web"))}px`],
          ["-leading", String(f(n(p, "lineHeight")))],
        ],
        dtcg: [
          ["-size", { $type: "dimension", $value: px(n(p, "web")) }],
          ["-leading", { $type: "number", $value: f(n(p, "lineHeight")) }],
        ],
        print: [["-size", f(n(p, "print")), "pt"]],
      };
    default:
      return undefined;
  }
}
