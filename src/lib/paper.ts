// 用紙の大きさ（mm）と、A0・B0 を半分ずつに切っていったときの位置。比較図（components/PaperCompare）で使う

export interface Sheet {
  name: string;
  w: number;
  h: number;
}

/** A判・B判の n 番の寸法（短辺 × 長辺、JIS の値） */
export const A_SIZES: Sheet[] = [
  { name: "A0", w: 841, h: 1189 },
  { name: "A1", w: 594, h: 841 },
  { name: "A2", w: 420, h: 594 },
  { name: "A3", w: 297, h: 420 },
  { name: "A4", w: 210, h: 297 },
  { name: "A5", w: 148, h: 210 },
  { name: "A6", w: 105, h: 148 },
  { name: "A7", w: 74, h: 105 },
];
export const B_SIZES: Sheet[] = [
  { name: "B0", w: 1030, h: 1456 },
  { name: "B1", w: 728, h: 1030 },
  { name: "B2", w: 515, h: 728 },
  { name: "B3", w: 364, h: 515 },
  { name: "B4", w: 257, h: 364 },
  { name: "B5", w: 182, h: 257 },
  { name: "B6", w: 128, h: 182 },
  { name: "B7", w: 91, h: 128 },
];

/** よく使う大きさ（同じ縮尺で重ねて比べる用） */
export const COMMON: Sheet[] = [
  { name: "A3", w: 297, h: 420 },
  { name: "B4", w: 257, h: 364 },
  { name: "A4", w: 210, h: 297 },
  { name: "B5", w: 182, h: 257 },
  { name: "A5", w: 148, h: 210 },
  { name: "B6", w: 128, h: 182 },
  { name: "はがき", w: 100, h: 148 },
  { name: "名刺", w: 55, h: 91 },
];

export interface Placed extends Sheet {
  x: number;
  y: number;
  /** 図の上での幅・高さ（向きを変えて置くことがある） */
  pw: number;
  ph: number;
}

/**
 * 0 番を横長に置き、1 番から順に「残りの半分」を取っていく配置。
 * 残りが横長なら左半分、縦長なら上半分を取る（取ったものは1つ小さい番号の半分の大きさ）
 */
export function halve(sizes: Sheet[]): Placed[] {
  const first = sizes[0];
  if (!first) return [];
  let rest = { x: 0, y: 0, w: first.h, h: first.w };
  const out: Placed[] = [];
  for (const s of sizes.slice(1)) {
    if (rest.w >= rest.h) {
      const pw = rest.w / 2;
      out.push({ ...s, x: rest.x, y: rest.y, pw, ph: rest.h });
      rest = { x: rest.x + pw, y: rest.y, w: pw, h: rest.h };
    } else {
      const ph = rest.h / 2;
      out.push({ ...s, x: rest.x, y: rest.y, pw: rest.w, ph });
      rest = { x: rest.x, y: rest.y + ph, w: rest.w, h: ph };
    }
  }
  return out;
}

/** a の面積は b の何倍か（小数1桁） */
export const areaRatio = (a: Sheet, b: Sheet): number =>
  Math.round(((a.w * a.h) / (b.w * b.h)) * 10) / 10;
