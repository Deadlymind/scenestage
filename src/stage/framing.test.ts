import { expect, it } from "vitest";
import { type Bounds, fitted, onPlane, pixels, project, view, within } from "./framing";
import { formats, plainCamera } from "./set";

const bounds: Bounds = { radius: 1.2, height: 2.1 };

it("matches the selected long edge", () => {
  expect(pixels("16:9", 1920)).toEqual({ width: 1920, height: 1080 });
  expect(pixels("4:5", 1200)).toEqual({ width: 960, height: 1200 });
});

it("keeps the products inside the frame, however they turn and whatever the format", () => {
  for (const aspect of Object.values(formats))
    for (const tilt of [0, 12, 45, 90])
      for (const lens of [24, 70, 135]) {
        const eye = view({ ...plainCamera, tilt, lens }, bounds, aspect);
        let furthest = 0;
        for (let step = 0; step < 72; step++)
          for (const y of [0, bounds.height]) {
            const angle = (step / 36) * Math.PI;
            const seen = project(eye, [Math.sin(angle) * bounds.radius, y, Math.cos(angle) * bounds.radius]);
            expect(seen.depth).toBeGreaterThan(0);
            furthest = Math.max(furthest, Math.abs(seen.x - 0.5), Math.abs(seen.y - 0.5));
          }
        // The nearest rim reaches exactly the margin of 13 per cent.
        expect(furthest).toBeCloseTo(0.37, 2);
      }
});

it("shows the same photo when it is only a part of a larger picture", () => {
  const whole = view({ ...plainCamera, x: 12, y: -7 }, bounds, 1);
  const place = { x: 0.5, y: 0.1, width: 0.4, height: 0.7 };
  const part = within(whole, place);
  const point = [0.4, 1.3, -0.2] as const;
  const alone = project(whole, point);
  const inside = project(part, point);
  expect(inside.x).toBeCloseTo(place.x + alone.x * place.width);
  expect(inside.y).toBeCloseTo(place.y + alone.y * place.height);
});

it("finds the place on the table under the pointer", () => {
  const eye = view({ ...plainCamera, tilt: 30 }, bounds, 1.5);
  const { x, y } = project(eye, [0.7, 0, -0.4]);
  const found = onPlane(eye, x, y);
  expect(found?.[0]).toBeCloseTo(0.7);
  expect(found?.[1]).toBeCloseTo(0);
  expect(found?.[2]).toBeCloseTo(-0.4);
  // Above the horizon there is no table.
  expect(onPlane(view({ ...plainCamera, tilt: 0 }, bounds, 1), 0.5, 0.2)).toBeNull();
});

it("fits a frame into a room", () => {
  expect(fitted(1000, 500, 1)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
  const place = fitted(400, 800, 2, 20);
  expect(place.x).toBeCloseTo(0.05);
  expect(place.y).toBeCloseTo(0.3875);
  expect(place.width).toBeCloseTo(0.9);
  expect(place.height).toBeCloseTo(0.225);
});
