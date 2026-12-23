// 色の組の見本（グラデーション・ダークモード・グラフ配色）：持ち帰る CSS・並べ替えの軸・数値を一か所で決める
import { contrast, normalizeHex, oklch } from "./color";

type Params = Record<string, unknown>;
interface Stop {
  hex: string;
  at: number;
}
interface Scheme {
  bg: string;
  ink: string;
  main: string;
}

export interface ColorSetSpec {
  css: (p: Params) => string;
  /** 小さな色札に塗る background の値 */
  chip: (p: Params) => string;
  sort?: { label: string; value: (p: Params) => number };
  values: (p: Params) => [string, string][];
}

const stops = (p: Params) => (p.stops as Stop[]).map((s) => ({ ...s, hex: normalizeHex(s.hex) }));
const r2 = (n: number) => n.toFixed(2);

/** グラデーションの CSS の値 */
export function gradientValue(p: Params): string {
  const list = stops(p)
    .map((s) => `${s.hex} ${s.at}%`)
    .join(", ");
  return p.type === "radial"
    ? `radial-gradient(circle at ${String(p.at ?? "50% 50%")}, ${list})`
    : `linear-gradient(${Number(p.angle)}deg, ${list})`;
}

/** 2色の OKLCH の明るさの差（0〜1） */
const lightGap = (a: string, b: string) => Math.abs(oklch(a).l - oklch(b).l);

/** グラフ配色：となり合う系列の明るさの差の最小（白黒で刷っても見分けやすいかの目安） */
export function minNeighborLightGap(colors: string[]): number {
  let min = 1;
  for (let i = 1; i < colors.length; i++)
    min = Math.min(min, lightGap(colors[i - 1] as string, colors[i] as string));
  return min;
}

export const colorSetSpecs: Record<string, ColorSetSpec> = {
  gradient: {
    css: (p) => `background: ${gradientValue(p)};`,
    chip: (p) => gradientValue(p),
    sort: { label: "端の明るさの差", value: (p) => gradientEndsGap(p) },
    values: (p) => [
      ["種類", p.type === "radial" ? "円形" : `直線 ${Number(p.angle)}°`],
      ["色数", String(new Set(stops(p).map((s) => s.hex)).size)],
      ["明るさの差", r2(gradientEndsGap(p))],
    ],
  },
  "dark-mode": {
    css: (p) => {
      const l = p.light as Scheme;
      const d = p.dark as Scheme;
      return [
        ":root {",
        "  color-scheme: light dark;",
        `  --bg: light-dark(${l.bg}, ${d.bg});`,
        `  --ink: light-dark(${l.ink}, ${d.ink});`,
        `  --main: light-dark(${l.main}, ${d.main});`,
        "}",
      ].join("\n");
    },
    chip: (p) =>
      `linear-gradient(90deg, ${(p.light as Scheme).bg} 50%, ${(p.dark as Scheme).bg} 50%)`,
    sort: {
      label: "暗い側の文字の比",
      value: (p) => contrast((p.dark as Scheme).ink, (p.dark as Scheme).bg),
    },
    values: (p) => {
      const l = p.light as Scheme;
      const d = p.dark as Scheme;
      return [
        ["明るい側 文字", r2(contrast(l.ink, l.bg))],
        ["明るい側 主色", r2(contrast(l.main, l.bg))],
        ["暗い側 文字", r2(contrast(d.ink, d.bg))],
        ["暗い側 主色", r2(contrast(d.main, d.bg))],
      ];
    },
  },
  scheme: {
    css: (p) =>
      ["bg", "ink", "main", "accent"]
        .map((k) => `--color-${k}: ${normalizeHex(String(p[k]))};`)
        .join("\n"),
    chip: (p) => hardStops([p.bg, p.main, p.accent, p.ink].map(String)),
    sort: { label: "背景の明るさ", value: (p) => oklch(normalizeHex(String(p.bg))).l },
    values: (p) => {
      const s = p as unknown as Scheme & { accent: string };
      return [
        ["文字と背景", r2(contrast(s.ink, s.bg))],
        ["主色と背景", r2(contrast(s.main, s.bg))],
        ["差し色と背景", r2(contrast(s.accent, s.bg))],
      ];
    },
  },
  "chart-colors": {
    css: (p) =>
      (p.colors as string[]).map((c, i) => `--series-${i + 1}: ${normalizeHex(c)};`).join("\n"),
    chip: (p) => hardStops(p.colors as string[]),
    sort: { label: "色数", value: (p) => (p.colors as string[]).length },
    values: (p) => {
      const cs = (p.colors as string[]).map(normalizeHex);
      return [
        ["色数", String(cs.length)],
        ["となりの明るさの差", r2(minNeighborLightGap(cs))],
        ["白地との比（最小）", r2(Math.min(...cs.map((c) => contrast(c, "#ffffff"))))],
      ];
    },
  },
};

function gradientEndsGap(p: Params): number {
  const s = stops(p);
  return lightGap((s[0] as Stop).hex, (s[s.length - 1] as Stop).hex);
}

/** 色を等分に並べた帯（境目をぼかさない） */
export function hardStops(colors: string[]): string {
  const w = 100 / colors.length;
  const parts = colors.map((c, i) => `${normalizeHex(c)} ${r1(i * w)}% ${r1((i + 1) * w)}%`);
  return `linear-gradient(90deg, ${parts.join(", ")})`;
}
const r1 = (n: number) => String(Math.round(n * 10) / 10);
