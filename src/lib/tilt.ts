// 端末の傾き・振りを、画面の座標（右と下が正）で「どちらへ落ちるか」に直す。画面には触らない
import type { Vec } from "./blocks";

const RAD = Math.PI / 180;
/** 横の傾きは大きめに受け取る（画面を見たまま傾けられる角度で転がるように） */
const SIDE = 1.8;

/** 画面の回転（度）に合わせて、端末の座標から画面の座標へ */
const onScreen = (v: Vec, angle: number): Vec => {
  const c = Math.cos(angle * RAD);
  const s = Math.sin(angle * RAD);
  return { x: v.x * c + v.y * s, y: v.y * c - v.x * s };
};

/** 前後の傾き beta・左右の傾き gamma（度）から、重力の向きと強さ（1 で普通の重さ） */
export function downOf(beta: number, gamma: number, angle = 0): Vec {
  const v = onScreen(
    { x: Math.cos(beta * RAD) * Math.sin(gamma * RAD), y: Math.sin(beta * RAD) },
    angle,
  );
  const lim = (n: number) => Math.max(-1.2, Math.min(1.2, n));
  // 横に広い側へだけ強める。縦向きでも横向きでも、画面の左右が対象
  return { x: lim(v.x * SIDE), y: lim(v.y) };
}

/** 端末を振った加速度（m/s²。端末の座標で上が正）が、中の部品に与える力。小さな揺れは捨てる */
export function jolt(ax: number, ay: number, angle = 0): Vec {
  if (Math.hypot(ax, ay) < 3) return { x: 0, y: 0 };
  const v = onScreen({ x: -ax / 9.8, y: ay / 9.8 }, angle);
  const lim = (n: number) => Math.max(-5, Math.min(5, n * 1.6));
  return { x: lim(v.x), y: lim(v.y) };
}
