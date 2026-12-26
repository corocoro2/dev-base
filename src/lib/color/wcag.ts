// WCAG 2.2 の相対輝度とコントラスト比。ブラウザ側からも読むので、色ライブラリは使わず #rgb / #rrggbb だけを受け付ける

function channels(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) throw new Error(`#rgb か #rrggbb で書いてください: ${hex}`);
  const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1];
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** 相対輝度（WCAG 2.2） */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(linear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** コントラスト比（1〜21）。小数第2位で丸めずに返す */
export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export const WCAG = { text: 4.5, large: 3, ui: 3 } as const;

// —— oklab での混色（CSS の color-mix(in oklab, a p%, b) と同じ考え方）——
export const toLinear = (hex: string) => channels(hex).map(linear) as [number, number, number];
export const fromLinear = (v: number): number =>
  v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055;

export function oklab([r, g, b]: [number, number, number]): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function linearFromOklab([L, a, b]: [number, number, number]): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** a を p（0〜1）、b を 1-p の割合で oklab で混ぜて #rrggbb で返す */
export function mixOklab(a: string, p: number, b: string): string {
  const x = oklab(toLinear(a));
  const y = oklab(toLinear(b));
  const m = x.map((v, i) => v * p + (y[i] as number) * (1 - p)) as [number, number, number];
  return `#${linearFromOklab(m)
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, fromLinear(v))) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** #rrggbb を [r, g, b]（0〜255） */
export function rgb255(hex: string): [number, number, number] {
  return channels(hex).map((v) => Math.round(v * 255)) as [number, number, number];
}

/** メインの上に載せる文字色：白と黒のうちコントラストが高いほう（自動で補う色） */
export function onColor(hex: string): string {
  return contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";
}
