import { describe, expect, it, test } from "vitest";
import { box, calm, makeBody, makeWorld, massOf, step, touch, turn } from "../../src/lib/blocks";

const DT = 1 / 120;
const room = () => {
  const w = makeWorld();
  w.bodies.push(
    makeBody(box(-100, 500, 900, 700), true),
    makeBody(box(-200, -500, 0, 600), true),
    makeBody(box(800, -500, 1000, 600), true),
  );
  return w;
};
const at = (l: number, t: number, s = 80) => makeBody(box(l, t, l + s, t + s));

test("四角の面積・重心・回りにくさ", () => {
  const m = massOf(box(10, 10, 20, 30));
  expect(m.area).toBeCloseTo(200);
  expect(m.c).toEqual({ x: 15, y: 20 });
  expect(m.inertia).toBeCloseTo((200 * (100 + 400)) / 12);
});

test("離れていれば触れず、重なれば 2 点で触れる", () => {
  expect(touch(at(0, 0), at(100, 0))).toEqual([]);
  const c = touch(at(0, 0), at(0, 75));
  expect(c).toHaveLength(2);
  expect(c[0]?.n.y).toBeCloseTo(1);
  expect(c[0]?.depth).toBeCloseTo(5);
});

test("積んだ山は、沈まず崩れずに止まる", () => {
  const w = room();
  const stack = [0, 1, 2, 3].map((i) => at(300, 400 - i * 100));
  w.bodies.push(...stack);
  for (let i = 0; i < 600; i++) step(w, DT);
  expect(calm(w)).toBe(true);
  stack.forEach((b, i) => {
    expect(b.y).toBeCloseTo(460 - i * 80, -0.5);
    expect(Math.abs(b.a)).toBeLessThan(0.02);
  });
});

test("ばらばらに落としても、部屋から出ず、重ならず、止まる", () => {
  const w = room();
  const many = Array.from({ length: 12 }, (_, i) => {
    const b = at(60 + (i % 5) * 140, -60 - Math.floor(i / 5) * 130, 60 + (i % 3) * 25);
    b.a = i * 0.7;
    turn(b);
    return b;
  });
  w.bodies.push(...many);
  for (let i = 0; i < 1500; i++) step(w, DT);
  expect(calm(w)).toBe(true);
  for (const b of many)
    for (const p of b.pts) {
      expect(p.x).toBeGreaterThan(-3);
      expect(p.x).toBeLessThan(803);
      expect(p.y).toBeLessThan(503);
    }
  many.forEach((a, i) => {
    for (const b of many.slice(i + 1)) for (const c of touch(a, b)) expect(c.depth).toBeLessThan(3);
  });
});

test("つかんだ部品は指の位置までついてくる", () => {
  const w = room();
  const b = at(300, 420);
  w.bodies.push(b);
  w.grabs.set(1, { body: b, at: { x: 0, y: 0 }, to: { x: 500, y: 200 } });
  for (let i = 0; i < 240; i++) step(w, DT);
  expect(Math.hypot(b.x - 500, b.y - 200)).toBeLessThan(12);
});

describe("落ちる向きと、指ごとのつかみ", () => {
  it("向きを右に変えると、右へ落ちる", () => {
    const w = makeWorld();
    const b = makeBody(box(0, 0, 40, 40));
    w.bodies = [b];
    w.down = { x: 1, y: 0 };
    for (let i = 0; i < 60; i++) step(w, 1 / 120);
    expect(b.x).toBeGreaterThan(100);
    expect(b.y).toBeCloseTo(20);
  });
  it("2つを別々の指で同時に持てる", () => {
    const w = makeWorld();
    const a = makeBody(box(0, 0, 40, 40));
    const b = makeBody(box(300, 0, 340, 40));
    w.bodies = [a, b];
    w.grabs.set(1, { body: a, at: { x: 0, y: 0 }, to: { x: 20, y: 200 } });
    w.grabs.set(2, { body: b, at: { x: 0, y: 0 }, to: { x: 320, y: -200 } });
    for (let i = 0; i < 120; i++) step(w, 1 / 120);
    expect(Math.abs(a.y - 200)).toBeLessThan(12);
    expect(Math.abs(b.y + 200)).toBeLessThan(12);
  });
});
