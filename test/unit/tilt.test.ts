import { describe, expect, it } from "vitest";
import { downOf, jolt } from "../../src/lib/tilt";

describe("端末の傾き", () => {
  it("立てて持つと下へ、右へ傾けると右へ、逆さにすると上へ落ちる", () => {
    expect(downOf(90, 0).y).toBeCloseTo(1);
    expect(downOf(90, 0).x).toBeCloseTo(0);
    expect(downOf(40, 40).x).toBeGreaterThan(0.5);
    expect(downOf(40, -40).x).toBeLessThan(-0.5);
    expect(downOf(-90, 0).y).toBeCloseTo(-1);
  });
  it("机に平らに置くと、どこへも落ちない", () => {
    const v = downOf(0, 0);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(0);
  });
  it("画面を横向きにして立てても、画面の下へ落ちる", () => {
    // 左に倒した横向き（angle 90）は、端末の左が画面の下になる
    expect(downOf(0, -90, 90).y).toBeGreaterThan(0.9);
    expect(downOf(0, 90, 270).y).toBeGreaterThan(0.9);
  });
  it("手の震えは捨て、振ると反対向きの力になり、強さには上限がある", () => {
    expect(jolt(1, 1)).toEqual({ x: 0, y: 0 });
    expect(jolt(15, 0).x).toBeLessThan(-1);
    expect(jolt(0, 15).y).toBeGreaterThan(1);
    expect(jolt(900, 0).x).toBe(-5);
  });
});
