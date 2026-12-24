// 動き比べ：長さ・速さの変わり方・距離・出し方・ずらす間を、1つずつ変えて並べる。
// 目安の値は当カタログで決めたもの。どれも、ほかの条件をそろえて同時に動かす（scripts/tempo.ts）

export type Frames = Record<string, string | number>[];
export interface Row {
  name: string;
  value: string;
  use: string;
  /** 貼って使う CSS */
  css: string;
  ms?: number;
  ease?: string;
  /** 省くと、点が端から端まで動く */
  frames?: Frames;
  /** ずらす間（ms）。並んだ棒を順に出す */
  gap?: number;
}
export interface Bench {
  id: string;
  name: string;
  /** 何をそろえ、何を変えているか */
  lead: string;
  /** 上の「長さ」で変わるか */
  timed: boolean;
  rows: Row[];
}

const OUT = "cubic-bezier(0.2, 0, 0, 1)";

/** ばね：行き過ぎて戻る動きを linear() の点にする */
export function spring(points = 24, damp = 5.5, turns = 1.6): string {
  const at = (t: number) => 1 - Math.exp(-damp * t) * Math.cos(2 * Math.PI * turns * t);
  const v = Array.from({ length: points + 1 }, (_, i) => {
    if (i === 0) return 0;
    return i === points ? 1 : Number(at(i / points).toFixed(3));
  });
  return `linear(${v.join(", ")})`;
}

/** 速さの変わり方を、横＝時間・縦＝進みの線にする（1 辺 100） */
export function curve(ease: string): string {
  const named: Record<string, string> = {
    linear: "0, 0, 1, 1",
    ease: "0.25, 0.1, 0.25, 1",
    "ease-in": "0.42, 0, 1, 1",
    "ease-out": "0, 0, 0.58, 1",
    "ease-in-out": "0.42, 0, 0.58, 1",
  };
  const nums = (s: string) => s.split(",").map(Number);
  if (ease.startsWith("linear(")) {
    const v = nums(ease.slice(7, -1));
    return `M${v.map((y, i) => `${((i / (v.length - 1)) * 100).toFixed(1)} ${(100 - y * 100).toFixed(1)}`).join("L")}`;
  }
  const [a = 0, b = 0, c = 1, d = 1] = nums(named[ease] ?? ease.slice(13, -1));
  const n = (x: number) => Number((x * 100).toFixed(1));
  return `M0 100C${n(a)} ${n(1 - b)} ${n(c)} ${n(1 - d)} 100 0`;
}

const len = (ms: number, use: string): Row => ({
  name: `${ms / 1000}秒`,
  value: `${ms}ms`,
  use,
  ms,
  ease: OUT,
  css: `transition-duration: ${ms}ms;`,
});
const ease = (name: string, value: string, use: string, label = value): Row => ({
  name,
  value: label,
  use,
  ease: value,
  css: `transition-timing-function: ${value};`,
});
const far = (px: number, use: string): Row => ({
  name: `${px}px`,
  value: `translate: 0 ${px}px`,
  use,
  ease: OUT,
  frames: [
    { opacity: 0, translate: `0 ${px}px` },
    { opacity: 1, translate: "0 0" },
  ],
  css: `@starting-style { opacity: 0; translate: 0 ${px}px; }`,
});
const way = (name: string, value: string, use: string, from: Row["frames"]): Row => ({
  name,
  value,
  use,
  ease: OUT,
  ...(from ? { frames: from } : {}),
  css: `@starting-style { ${value.split("、").join("; ")}; }`,
});
const gap = (ms: number, use: string): Row => ({
  name: ms ? `${ms / 1000}秒` : "同時",
  value: `${ms}ms`,
  use,
  gap: ms,
  ease: OUT,
  frames: [
    { opacity: 0, translate: "0 12px" },
    { opacity: 1, translate: "0 0" },
  ],
  css: `transition-delay: calc(var(--i) * ${ms}ms); /* --i は 0 から始まる並び順 */`,
});

export const BENCHES: Bench[] = [
  {
    id: "length",
    name: "長さ",
    lead: "動く距離と、速さの変わり方は同じです。かかる時間だけを変えています。",
    timed: false,
    rows: [
      len(100, "色や下線が替わる"),
      len(200, "ボタンのホバー、小さな開閉"),
      len(300, "メニューやモーダルが出る"),
      len(500, "画面の大きな面が動く"),
      len(800, "最初の1回だけ見せる絵"),
      len(1200, "操作のたびに出すと、待たされる長さ"),
    ],
  },
  {
    id: "ease",
    name: "速さの変わり方",
    lead: "距離と長さは同じです。線は、横が時間、縦が進んだ割合です。",
    timed: true,
    rows: [
      ease("一定", "linear", "回り続ける印、進み具合の棒"),
      ease("後半でゆるむ", "ease-out", "画面に入ってくるもの"),
      ease("強くゆるむ", OUT, "メニューやモーダルが出る"),
      ease("前半がゆっくり", "ease-in", "画面から出ていくもの"),
      ease("両端がゆっくり", "ease-in-out", "画面の中で場所を移すもの"),
      ease("行き過ぎて戻る", "cubic-bezier(0.34, 1.56, 0.64, 1)", "お気に入りの星、完了の印"),
      ease("ばね", spring(), "指を離したカードが戻る", "linear(…) 25点"),
    ],
  },
  {
    id: "distance",
    name: "動く距離",
    lead: "長さと、速さの変わり方は同じです。下からずれる量だけを変えています。",
    timed: true,
    rows: [
      far(4, "表の行、小さな文字"),
      far(8, "カード、知らせ"),
      far(16, "見出し、写真"),
      far(32, "画面の幅いっぱいの面"),
      far(64, "文字を読む前に動きが目に入る距離"),
    ],
  },
  {
    id: "way",
    name: "出し方",
    lead: "長さと、速さの変わり方は同じです。出る前の形だけを変えています。",
    timed: true,
    rows: [
      way("濃くなる", "opacity: 0", "動きを減らす設定でも使える", [{ opacity: 0 }, { opacity: 1 }]),
      way("下から", "opacity: 0、translate: 0 12px", "カードや見出し", [
        { opacity: 0, translate: "0 12px" },
        { opacity: 1, translate: "0 0" },
      ]),
      way("少し縮んだ所から", "opacity: 0、scale: 0.96", "モーダル、メニュー", [
        { opacity: 0, scale: 0.96 },
        { opacity: 1, scale: 1 },
      ]),
      way("小さい所から", "opacity: 0、scale: 0.6", "完了の印、数字の印", [
        { opacity: 0, scale: 0.6 },
        { opacity: 1, scale: 1 },
      ]),
      way("左からめくる", "clip-path: inset(0 100% 0 0)", "写真、帯、見出しの下線", [
        { clipPath: "inset(0 100% 0 0)" },
        { clipPath: "inset(0 0 0 0)" },
      ]),
      way("ぼけから", "opacity: 0、filter: blur(12px)", "写真1枚。広い面では重い", [
        { opacity: 0, filter: "blur(12px)" },
        { opacity: 1, filter: "blur(0px)" },
      ]),
    ],
  },
  {
    id: "gap",
    name: "ずらす間",
    lead: "5つの出方は同じです。次のものが動き出すまでの間だけを変えています。",
    timed: true,
    rows: [
      gap(0, "まとめて1つに見せる"),
      gap(30, "表の行、多い項目"),
      gap(60, "カードの並び"),
      gap(120, "3つまでの特長"),
      gap(240, "順番そのものを見せる手順"),
    ],
  },
];
