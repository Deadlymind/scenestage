import { expect, it } from "vitest";
import { disc, moves, sky, spread } from "./sampling";

it("spreads the exposures evenly, however many there are", () => {
  for (const use of [0, 3, 6])
    for (const count of [16, 48]) {
      const points = Array.from({ length: count }, (_, index) => spread(index, use));
      const mean = (at: 0 | 1) => points.reduce((sum, point) => sum + point[at], 0) / count;
      const off = count > 40 ? 0.05 : 0.1;
      expect(Math.abs(mean(0) - 0.5)).toBeLessThan(off);
      expect(Math.abs(mean(1) - 0.5)).toBeLessThan(off);
      // Every quarter of the square gets its share.
      const quarter = points.filter(([u, v]) => u < 0.5 && v < 0.5).length;
      expect(quarter / count).toBeGreaterThan(0.12);
      expect(quarter / count).toBeLessThan(0.38);
    }
});

it("stays on the lamp, in the lens and above the table", () => {
  for (let index = 0; index < 64; index++) {
    const step = moves(index, 2);
    expect(Math.hypot(...step.lens)).toBeLessThanOrEqual(1);
    expect(Math.abs(step.pixel[0])).toBeLessThanOrEqual(0.5);
    expect(step.lamps).toHaveLength(2);
    expect(Math.hypot(...step.sky)).toBeCloseTo(1);
    expect(step.sky[1]).toBeGreaterThan(0);
  }
  expect(disc([0.5, 0.5])).toEqual([0, 0]);
  expect(Math.hypot(...disc([1, 0.2]))).toBeCloseTo(1);
  expect(sky([1, 0])[1]).toBeCloseTo(1);
});
