// 表紙で落ちて積もる部品の物理。回転する凸多角形どうしの当たり（分離軸）と、
// くり返しで力をつり合わせる解き方（積んでも沈まない・滑らない）だけを持つ小さな実装。画面には触らない
export interface Vec {
  x: number;
  y: number;
}
export interface Body {
  /** 重心の位置と向き（ラジアン） */
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  w: number;
  /** 重心を原点にした頂点（右回り・画面の座標は下が正） */
  hull: Vec[];
  /** 重さと回りにくさの逆数。0 は動かないもの */
  im: number;
  ii: number;
  /** 今の向きでの頂点 */
  pts: Vec[];
}
interface Contact {
  a: Body;
  b: Body;
  p: Vec;
  n: Vec;
  depth: number;
  key: string;
  jn: number;
  jt: number;
  bounce: number;
}
export interface Grab {
  body: Body;
  /** つかんだ点（重心からの位置。向きを戻した座標） */
  at: Vec;
  to: Vec;
}
export interface World {
  bodies: Body[];
  gravity: number;
  /** 落ちる向きと強さ。普段は真下。端末を傾けると変わる */
  down: Vec;
  held: Map<string, { jn: number; jt: number }>;
  /** つかんでいるところ。指ごとに1つ */
  grabs: Map<number, Grab>;
}

const FRICTION = 0.45;
const BOUNCE = 0.28;
const SLOP = 0.4;
const ROUNDS = 10;

export const makeWorld = (gravity = 2200): World => ({
  bodies: [],
  gravity,
  down: { x: 0, y: 1 },
  held: new Map(),
  grabs: new Map(),
});

const cross = (a: Vec, b: Vec) => a.x * b.y - a.y * b.x;

/** 面積・重心・回りにくさ */
export function massOf(points: readonly Vec[]): { area: number; c: Vec; inertia: number } {
  let area = 0;
  let cx = 0;
  let cy = 0;
  let inertia = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length] ?? p;
    const k = cross(p, q);
    area += k / 2;
    cx += ((p.x + q.x) * k) / 6;
    cy += ((p.y + q.y) * k) / 6;
    inertia += (k * (p.x * p.x + p.x * q.x + q.x * q.x + p.y * p.y + p.y * q.y + q.y * q.y)) / 12;
  });
  const c = { x: cx / area, y: cy / area };
  return { area, c, inertia: inertia - area * (c.x * c.x + c.y * c.y) };
}

export function turn(b: Body): void {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  b.pts = b.hull.map((p) => ({ x: b.x + p.x * c - p.y * s, y: b.y + p.x * s + p.y * c }));
}

/** 頂点（右回り）から部品を作る。fixed は動かない壁や文字 */
export function makeBody(points: readonly Vec[], fixed = false): Body {
  const m = massOf(points);
  const b: Body = {
    x: m.c.x,
    y: m.c.y,
    a: 0,
    vx: 0,
    vy: 0,
    w: 0,
    hull: points.map((p) => ({ x: p.x - m.c.x, y: p.y - m.c.y })),
    im: fixed ? 0 : 1 / m.area,
    ii: fixed ? 0 : 1 / m.inertia,
    pts: [],
  };
  turn(b);
  return b;
}

export const box = (l: number, t: number, r: number, b: number): Vec[] => [
  { x: l, y: t },
  { x: r, y: t },
  { x: r, y: b },
  { x: l, y: b },
];

/** a の辺のうち、b がいちばん浅くしか入り込んでいない辺 */
function faceOf(a: Body, b: Body): { gap: number; i: number; n: Vec } {
  let best = { gap: Number.NEGATIVE_INFINITY, i: 0, n: { x: 0, y: 0 } };
  a.pts.forEach((p, i) => {
    const q = a.pts[(i + 1) % a.pts.length] ?? p;
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const n = { x: (q.y - p.y) / len, y: -(q.x - p.x) / len };
    let gap = Number.POSITIVE_INFINITY;
    for (const v of b.pts) gap = Math.min(gap, (v.x - p.x) * n.x + (v.y - p.y) * n.y);
    if (gap > best.gap) best = { gap, i, n };
  });
  return best;
}

/** 2つが触れている点（最大2つ）。n は a から b への向き */
export function touch(a: Body, b: Body): { p: Vec; n: Vec; depth: number; id: string }[] {
  const fa = faceOf(a, b);
  if (fa.gap > 0) return [];
  const fb = faceOf(b, a);
  if (fb.gap > 0) return [];
  const flip = fb.gap > fa.gap + 0.1;
  const [ref, inc, f] = flip ? [b, a, fb] : [a, b, fa];
  const r1 = ref.pts[f.i] as Vec;
  const r2 = ref.pts[(f.i + 1) % ref.pts.length] as Vec;
  // 相手側で、いちばん向かい合っている辺
  let j = 0;
  let low = Number.POSITIVE_INFINITY;
  inc.pts.forEach((p, i) => {
    const q = inc.pts[(i + 1) % inc.pts.length] ?? p;
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const d = ((q.y - p.y) * f.n.x - (q.x - p.x) * f.n.y) / len;
    if (d < low) {
      low = d;
      j = i;
    }
  });
  let seg = [inc.pts[j] as Vec, inc.pts[(j + 1) % inc.pts.length] as Vec];
  // 基準の辺の両端で切りそろえる
  const len = Math.hypot(r2.x - r1.x, r2.y - r1.y) || 1;
  const t = { x: (r2.x - r1.x) / len, y: (r2.y - r1.y) / len };
  for (const [o, s] of [
    [r1, 1],
    [r2, -1],
  ] as const) {
    const [p, q] = seg as [Vec, Vec];
    const dp = ((p.x - o.x) * t.x + (p.y - o.y) * t.y) * s;
    const dq = ((q.x - o.x) * t.x + (q.y - o.y) * t.y) * s;
    if (dp < 0 && dq < 0) return [];
    const k = dp / (dp - dq);
    const cut = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
    seg = [dp < 0 ? cut : p, dq < 0 ? cut : q];
  }
  const n = flip ? { x: -f.n.x, y: -f.n.y } : f.n;
  return seg.flatMap((p, i) => {
    const d = (p.x - r1.x) * f.n.x + (p.y - r1.y) * f.n.y;
    return d <= 0 ? [{ p, n, depth: -d, id: `${flip ? "b" : "a"}${f.i}.${j}.${i}` }] : [];
  });
}

function kick(b: Body, r: Vec, x: number, y: number, s: number): void {
  b.vx += x * b.im * s;
  b.vy += y * b.im * s;
  b.w += (r.x * y - r.y * x) * b.ii * s;
}

/** dt 秒だけ進める */
export function step(world: World, dt: number): void {
  const { bodies } = world;
  for (const b of bodies) {
    if (!b.im) continue;
    b.vx += world.gravity * world.down.x * dt;
    b.vy += world.gravity * world.down.y * dt;
  }

  const contacts: Contact[] = [];
  bodies.forEach((a, i) => {
    for (let k = i + 1; k < bodies.length; k++) {
      const b = bodies[k] as Body;
      if (a.im + b.im === 0) continue;
      for (const c of touch(a, b)) {
        const key = `${i}:${k}:${c.id}`;
        const old = world.held.get(key);
        const v = speedAt(a, b, c.p, c.n);
        contacts.push({
          a,
          b,
          p: c.p,
          n: c.n,
          depth: c.depth,
          key,
          jn: old?.jn ?? 0,
          jt: old?.jt ?? 0,
          bounce: v < -160 ? -v * BOUNCE : 0,
        });
      }
    }
  });
  // 前の瞬間に釣り合っていた力から始めると、積んだ山が震えない
  for (const c of contacts) push(c, c.jn, c.jt);

  for (let r = 0; r < ROUNDS; r++) {
    for (const g of world.grabs.values()) pull(g, dt);
    for (const c of contacts) {
      const ra = { x: c.p.x - c.a.x, y: c.p.y - c.a.y };
      const rb = { x: c.p.x - c.b.x, y: c.p.y - c.b.y };
      const t = { x: -c.n.y, y: c.n.x };
      const bias = Math.max(c.bounce, (0.18 / dt) * Math.max(0, c.depth - SLOP));
      const m = c.a.im + c.b.im;
      const kn = m + cross(ra, c.n) ** 2 * c.a.ii + cross(rb, c.n) ** 2 * c.b.ii;
      const jn = Math.max(0, c.jn + (bias - speedAt(c.a, c.b, c.p, c.n)) / kn);
      push(c, jn - c.jn, 0);
      c.jn = jn;
      const kt = m + cross(ra, t) ** 2 * c.a.ii + cross(rb, t) ** 2 * c.b.ii;
      const max = FRICTION * c.jn;
      const jt = Math.max(-max, Math.min(max, c.jt - speedAt(c.a, c.b, c.p, t) / kt));
      push(c, 0, jt - c.jt);
      c.jt = jt;
    }
  }
  world.held = new Map(contacts.map((c) => [c.key, { jn: c.jn, jt: c.jt }]));

  for (const b of bodies) {
    if (!b.im) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.w * dt;
    b.w *= 0.998;
    turn(b);
  }
}

function speedAt(a: Body, b: Body, p: Vec, n: Vec): number {
  const vx = b.vx - b.w * (p.y - b.y) - a.vx + a.w * (p.y - a.y);
  const vy = b.vy + b.w * (p.x - b.x) - a.vy - a.w * (p.x - a.x);
  return vx * n.x + vy * n.y;
}

function push(c: Contact, jn: number, jt: number): void {
  const x = c.n.x * jn - c.n.y * jt;
  const y = c.n.y * jn + c.n.x * jt;
  kick(c.a, { x: c.p.x - c.a.x, y: c.p.y - c.a.y }, x, y, -1);
  kick(c.b, { x: c.p.x - c.b.x, y: c.p.y - c.b.y }, x, y, 1);
}

/** つかんだ点を指の位置へ引き寄せる */
function pull(g: Grab, dt: number): void {
  const b = g.body;
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const r = { x: g.at.x * c - g.at.y * s, y: g.at.x * s + g.at.y * c };
  const k = 0.16 / dt;
  const lim = 3200;
  const want = (d: number) => Math.max(-lim, Math.min(lim, d * k));
  const ex = want(g.to.x - b.x - r.x) - (b.vx - b.w * r.y);
  const ey = want(g.to.y - b.y - r.y) - (b.vy + b.w * r.x);
  const k11 = b.im + b.ii * r.y * r.y;
  const k22 = b.im + b.ii * r.x * r.x;
  const k12 = -b.ii * r.x * r.y;
  const det = k11 * k22 - k12 * k12 || 1;
  kick(b, r, (k22 * ex - k12 * ey) / det, (k11 * ey - k12 * ex) / det, 0.6);
}

/** ほとんど動いていないか */
export const calm = (world: World): boolean =>
  world.bodies.every((b) => !b.im || (Math.hypot(b.vx, b.vy) < 7 && Math.abs(b.w) < 0.06));
