import { describe, expect, it } from "vitest";
import { gradientValue, hardStops, minNeighborLightGap } from "../../src/lib/colorsets";

describe("色の組", () => {
  it("直線と円形のグラデーションを CSS で書く", () => {
    const stops = [
      { hex: "#000000", at: 0 },
      { hex: "#ffffff", at: 100 },
    ];
    expect(gradientValue({ type: "linear", angle: 90, stops })).toBe(
      "linear-gradient(90deg, #000000 0%, #ffffff 100%)",
    );
    expect(gradientValue({ type: "radial", at: "30% 30%", stops })).toBe(
      "radial-gradient(circle at 30% 30%, #000000 0%, #ffffff 100%)",
    );
  });
  it("色を等分した帯は境目がぼけない", () => {
    expect(hardStops(["#000", "#fff"])).toBe(
      "linear-gradient(90deg, #000000 0% 50%, #ffffff 50% 100%)",
    );
  });
  it("となりの明るさの差は最小を返す", () => {
    expect(minNeighborLightGap(["#000000", "#ffffff"])).toBeCloseTo(1, 2);
    expect(minNeighborLightGap(["#000000", "#ffffff", "#ffffff"])).toBe(0);
  });
});
