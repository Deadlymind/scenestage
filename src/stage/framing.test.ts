import { expect, it } from "vitest";
import { type Bounds, closest, fitted, pixels, plus, project, type Vec, type View, view, within } from "./framing";
import { roll, sweep } from "./light";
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

/** Where the ray through a point of the picture goes, from -1 to 1 across and up: its way with every step away from the camera. */
const ray = (of: View, x: number, y: number): Vec => plus(plus([-of.back[0], -of.back[1], -of.back[2]], of.right, (x - of.ox) / of.sx), of.up, (y - of.oy) / of.sy);

it("knows how far away the closest thing in the picture is", () => {
  // Six mugs in a row from the front with a long lens: half a picture is 12 mm of film high on 135 mm.
  const row: Bounds = { radius: 4, height: 0.94 };
  const eye = view({ ...plainCamera, tilt: 0, lens: 135, stop: 0 }, row, 16 / 9);
  // The table at the lower edge: 0.47 below the camera, which is 0.47 * 135 / 12 away.
  expect(closest(eye, row, -9.6)).toBeCloseTo(5.2875, 4);
  // From above it is the top of the products.
  const top = view({ ...plainCamera, tilt: 90, lens: 135, stop: 0 }, row, 1);
  expect(closest(top, row, -9.6)).toBeCloseTo(top.distance - 0.47, 4);
  // In a smaller photo from above the paper behind them comes in, and it goes up towards the camera. The edge is 12 mm of film away from the middle, at 40 per cent.
  const small = view({ ...plainCamera, tilt: 90, lens: 135, zoom: 40, stop: 0 }, row, 1);
  expect(closest(small, row, -9.6)).toBeCloseTo((9.6 * 135 * 0.4) / 12, 4);
  // An open lens sees from a little further down: f/2.8 at 135 mm is an opening of 24 mm to each side.
  const open = view({ ...plainCamera, tilt: 0, lens: 135, stop: 2.8 }, row, 16 / 9);
  expect(closest(open, row, -9.6)).toBeCloseTo((0.47 - 0.2410714) * 11.25, 4);
});

it("cuts nothing off, and counts depth finely enough for a print on a mug", () => {
  for (const set of [{ radius: 0.41, height: 0.94 }, bounds, { radius: 4, height: 0.94 }, { radius: 9.9, height: 6 }])
    for (const aspect of Object.values(formats))
      for (const tilt of [0, 12, 45, 90])
        for (const lens of [24, 70, 135])
          for (const zoom of [40, 100, 400]) {
            const eye = view({ ...plainCamera, tilt, lens, zoom }, set, aspect);
            const paper = sweep(set);
            const near = closest(eye, set, paper.start);
            for (let step = 0; step < 72; step++)
              for (const y of [0, set.height]) {
                const angle = (step / 36) * Math.PI;
                expect(project(eye, [Math.sin(angle) * set.radius, y, Math.cos(angle) * set.radius]).depth).toBeGreaterThan(near - 1e-6);
              }
            for (const y of [-1, 0, 1]) {
              const [, down, back] = ray(eye, 0, y);
              const [table, wall] = [down < 0 ? eye.eye[1] / -down : Infinity, back < 0 ? (paper.wall - eye.eye[2]) / back : Infinity];
              expect(Math.min(table, wall)).toBeGreaterThan(near - 1e-6);
            }
            // The print lies 0.05 mm above the mug. A step of depth, in 24 bits, has to be smaller than that, also at the far end of the set.
            const depth = eye.distance + set.radius;
            const stepOf = (from: number) => (depth ** 2 * (1 / from - 1 / 600)) / 2 ** 24;
            if (set.height < 6) expect(stepOf(Math.max(0.12, near * 0.8))).toBeLessThan(0.0003);
          }
});

it("lays out paper as far as any picture sees", () => {
  // The largest set there can be is six models of 600 mm. The studio shows more than the photo, here a tall one in a wide window.
  const place = { x: 0.33, y: 0.05, width: 0.34, height: 0.9 };
  for (const set of [{ radius: 4, height: 0.94 }, { radius: 9.9, height: 6 }]) {
    const paper = sweep(set);
    for (const aspect of Object.values(formats))
      for (const tilt of [0, 12, 45, 90])
        for (const lens of [24, 135])
          for (const [zoom, x, y] of [
            [40, 0, 0],
            [40, 45, 45],
            [40, -45, -45],
            [100, 0, 45],
          ]) {
            const eye = within(view({ ...plainCamera, tilt, lens, zoom, x, y }, set, aspect), place);
            for (const [across, up] of [
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ]) {
              const way = ray(eye, across, up);
              const table = way[1] < 0 ? plus(eye.eye, way, eye.eye[1] / -way[1]) : null;
              // Down to the table, or else on to the wall.
              const at = table && table[2] > paper.start ? table : plus(eye.eye, way, (paper.wall - eye.eye[2]) / way[2]);
              expect(Math.abs(at[0])).toBeLessThan(roll.wide);
              expect(at[1]).toBeLessThan(roll.high);
              expect(at[2] - paper.start).toBeLessThan(roll.front);
            }
          }
  }
});

it("fits a frame into a room", () => {
  expect(fitted(1000, 500, 1)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
  expect(fitted(400, 800, 2)).toEqual({ x: 0, y: 0.375, width: 1, height: 0.25 });
});
