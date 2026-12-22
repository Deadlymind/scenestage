import { expect, it } from "vitest";
import { trio } from "@/home/sets";
import { project, view } from "./framing";
import { headAt } from "./light";
import { staged } from "./looks";
import { boundsOf } from "./measure";
import { ranges } from "./set";

it("hangs a lamp where one can see it, wherever it is moved", () => {
  const set = staged(trio, "arctic", "bright", { tilt: 11, lens: 62, format: "1:1" });
  const bounds = boundsOf(set);
  const eye = view(set.camera, bounds);
  for (let angle = -180; angle < 180; angle += 15)
    for (const height of [...ranges.lamp.height, 30, 60]) {
      const { x, y } = project(eye, headAt({ angle, height }, bounds));
      expect(Math.abs(x - 0.5), `${angle}° around, ${height}° up`).toBeLessThan(0.6);
      expect(y, `${angle}° around, ${height}° up`).toBeGreaterThan(-0.06);
      expect(y, `${angle}° around, ${height}° up`).toBeLessThan(0.5);
    }
  // Left is left, and higher is higher.
  const at = (angle: number, height: number) => project(eye, headAt({ angle, height }, bounds));
  expect(at(-60, 30).x).toBeLessThan(at(60, 30).x);
  expect(at(-60, 55).y).toBeLessThan(at(-60, 15).y);
});
