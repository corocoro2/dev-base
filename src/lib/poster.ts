// 「原稿が、ポスターになるまで」の決めごと。並び順がそのまま足していく順番になる
export const DECISIONS = [
  "space",
  "size",
  "font",
  "layout",
  "rule",
  "pic",
  "shape",
  "color",
  "motion",
] as const;
export type Decision = (typeof DECISIONS)[number];

/** 各段で効いている決めごと：最初は完成形、次に全部外し、そこから1つずつ足す */
export function decisionsAt(step: number): Decision[] {
  return step <= 0 ? [...DECISIONS] : DECISIONS.slice(0, step - 1);
}

/** 1行の原稿を「かたまり（途中で折り返さない）」と文字に分ける。区切りは | */
export function phrases(text: string): string[][] {
  return text
    .split("|")
    .filter(Boolean)
    .map((p) => [...p]);
}

/** 湯の1列。両端は壁、点どうしが引き合って波が伝わる */
export interface Water {
  h: Float32Array;
  v: Float32Array;
}
export const makeWater = (points: number): Water => ({
  h: new Float32Array(points),
  v: new Float32Array(points),
});

const PULL = 0.22;
const REST = 0.006;
const DRAG = 0.982;

/** 1コマ進める（60fps の1コマ分） */
export function stepWater({ h, v }: Water): void {
  const n = h.length;
  for (let i = 0; i < n; i++) {
    const c = h[i] ?? 0;
    const l = h[i - 1] ?? c;
    const r = h[i + 1] ?? c;
    v[i] = ((v[i] ?? 0) + PULL * (l + r - 2 * c) - REST * c) * DRAG;
  }
  for (let i = 0; i < n; i++) h[i] = (h[i] ?? 0) + (v[i] ?? 0);
}

/** 位置 at（0〜1）に力を加える。まわりの点にもなだらかに配る */
export function push(w: Water, at: number, force: number): void {
  const c = at * (w.h.length - 1);
  for (let i = Math.max(0, Math.floor(c) - 3); i <= Math.min(w.h.length - 1, c + 4); i++)
    w.v[i] = (w.v[i] ?? 0) + force * Math.exp(-((i - c) ** 2) / 3);
}

/** 位置 at（0〜1）の水面の高さ */
export function levelAt(w: Water, at: number): number {
  const x = Math.min(1, Math.max(0, at)) * (w.h.length - 1);
  const i = Math.floor(x);
  const a = w.h[i] ?? 0;
  return a + ((w.h[i + 1] ?? a) - a) * (x - i);
}

/** 絵の座標：幅 1600・高さ 1000。奥から手前へ3列の湯 */
export const SCENE = { w: 1600, h: 1000 };
export const ROWS = [
  { y: 738, amp: 5, len: 300, speed: 0.9, r: 33 },
  { y: 806, amp: 7, len: 390, speed: 0.7, r: 44 },
  { y: 890, amp: 9, len: 520, speed: 0.55, r: 58 },
] as const;
export const POINTS = 65;

/** 何もしなくても続く、ゆったりしたうねり */
export function swell(row: number, x: number, t: number): number {
  const r = ROWS[row];
  if (!r) return 0;
  return (
    r.amp * Math.sin((x / r.len) * Math.PI * 2 + t * r.speed + row * 2) +
    r.amp * 0.4 * Math.sin((x / r.len) * 4.1 - t * r.speed * 1.3)
  );
}

/** 湯の列の形（SVG の path） */
export function waterPath(row: number, t: number, w?: Water): string {
  const y0 = ROWS[row]?.y ?? 0;
  let d = "";
  for (let i = 0; i < POINTS; i++) {
    const x = (SCENE.w * i) / (POINTS - 1);
    d += `${i ? "L" : "M"}${x} ${(y0 + swell(row, x, t) + (w?.h[i] ?? 0)).toFixed(1)}`;
  }
  return `${d}V1010H0Z`;
}

/** はじめから浮かんでいるゆず：[列, x, 傾き] */
export const YUZU: readonly (readonly [number, number, number])[] = [
  [0, 560, 12],
  [0, 905, -20],
  [0, 1010, 40],
  [1, 700, -14],
  [1, 1130, 24],
  [1, 330, 8],
  [2, 520, 30],
  [2, 930, -10],
  [2, 1330, 16],
];
/** 水面から見えている高さ（半径に対する中心の沈み具合） */
export const FLOAT = 0.22;
