// 紙を組み立てる：おもて1枚（チラシ・品書き・名刺の見本）と、うら面に並べる情報の決まりごと。
// 割り当ては受け渡し URL と同じ形（paper:枠 → 値）。言葉と写真は端末の中だけに置く
import type { Sheet } from "./paper";

export const PAPER_KEY = "build-paper:v1";
export const PAPER_WORDS_KEY = "build-paper-words:v1";
export const pkey = (slot: string) => `paper:${slot}`;

/** 作れる紙。値は分類 ID で、URL にも入る */
export const KINDS = [
  { id: "flyer", label: "チラシ・ポスター", back: true },
  { id: "menu-card", label: "品書き", back: true },
  { id: "name-card", label: "名刺", back: false },
] as const;
export type KindId = (typeof KINDS)[number]["id"];
export const kindOf = (picks: Record<string, string>) =>
  KINDS.find((k) => k.id === picks[pkey("kind")]) ?? KINDS[0];
/** うら面に並べる見本の分類 */
export const BACK_CATEGORY = "info-block";
export const PAPER_CATEGORIES = [...KINDS.map((k) => k.id), BACK_CATEGORY];

/** 選べる大きさ。見本は A・B 判の縦横比（1:1.41）で組んである */
export const PAPER_SIZES: readonly (Sheet & { id: string })[] = [
  { id: "a3", name: "A3", w: 297, h: 420 },
  { id: "b4", name: "B4", w: 257, h: 364 },
  { id: "a4", name: "A4", w: 210, h: 297 },
  { id: "b5", name: "B5", w: 182, h: 257 },
  { id: "a5", name: "A5", w: 148, h: 210 },
  { id: "b6", name: "B6", w: 128, h: 182 },
];
/** 仕上がりの大きさ（mm）。名刺は見本の向きで決まる */
export function sizeOf(picks: Record<string, string>, tall = false): Sheet {
  if (kindOf(picks).id === "name-card")
    return tall ? { name: "名刺", w: 55, h: 91 } : { name: "名刺", w: 91, h: 55 };
  const id = picks[pkey("size")] ?? "a4";
  return (PAPER_SIZES.find((s) => s.id === id) ?? PAPER_SIZES[2]) as Sheet;
}

/** うら面に並べられる数。これより多いと A5 で文字が読めない大きさになる */
export const BACK_MAX = 8;
export function backOf(picks: Record<string, string>): string[] {
  if (!kindOf(picks).back) return [];
  const v = picks[pkey("back")] ?? "";
  return [...new Set(v.split("-").filter((x) => /^ib\d+$/.test(x)))].slice(0, BACK_MAX);
}
export function withBack(picks: Record<string, string>, ids: string[]): Record<string, string> {
  const { [pkey("back")]: _, ...rest } = picks;
  return ids.length ? { ...rest, [pkey("back")]: ids.slice(0, BACK_MAX).join("-") } : rest;
}

/** ヒアリングの「大きさは」の見本 → 紙の大きさ */
export function sizeFromName(name: string): string | undefined {
  return PAPER_SIZES.find((s) => new RegExp(`(^|[^A-Z0-9])${s.name}([^0-9]|$)`).test(name))?.id;
}

export interface Fit {
  cols: 1 | 2;
  /** 見本の倍率 */
  z: number;
  /** 段ごとの、何番目の見本か */
  rows: number[][];
}
/**
 * うら面の並べ方：1段か2段で、紙に収まるいちばん大きな倍率を選ぶ。
 * heights は、幅 w で組んだときの見本の高さ。gap は段の間、pad は見本1つの上下の余白
 */
export function arrange(
  heights: number[],
  room: { w: number; h: number },
  w = 284,
  gap = 32,
  pad = 38,
): Fit {
  const tries = ([1, 2] as const)
    .filter((c) => c <= Math.max(1, heights.length))
    .map((cols): Fit => {
      const rows: number[][] = Array.from({ length: cols }, () => []);
      const sum = rows.map(() => 0);
      heights.forEach((x, i) => {
        // 短い段へ順に入れる（上から読む順を大きく崩さない）
        const at = sum.indexOf(Math.min(...sum));
        rows[at]?.push(i);
        sum[at] = (sum[at] as number) + x;
      });
      const wide = (room.w - gap * (cols - 1)) / cols / w;
      const tall = Math.min(
        ...rows.map((r, i) => (room.h - pad * r.length) / Math.max(1, sum[i] ?? 1)),
      );
      return { cols, rows, z: Math.min(2, wide, tall) };
    });
  return tries.reduce((a, b) => (b.z > a.z * 1.02 ? b : a));
}
