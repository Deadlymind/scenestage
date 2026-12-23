import { afterEach, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { staged } from "./looks";
import { distanceOf, lampInWords, lightingPlan, onTurntable, planOf, reachOf } from "./plan";
import { lamp, product, ranges } from "./set";

afterEach(() => setDictionary("en", {}));

it("keeps lamps in order on its logarithmic scale", () => {
  const [near, far] = ranges.lamp.distance;
  expect(reachOf(near)).toBeLessThan(reachOf(1000));
  expect(reachOf(far)).toBeCloseTo(1);
  for (const distance of [near, 600, 1400, far]) expect(distanceOf(reachOf(distance))).toBeCloseTo(distance);
  // Dragged beyond the plan, a lamp stays on it.
  expect(distanceOf(5)).toBe(far);
  expect(distanceOf(0)).toBe(near);
});

it("moves a product where the pointer goes, however the table is turned", () => {
  for (const turn of [0, 35, 90, 215]) {
    const set = staged([product("can", { x: 30, z: -20 })], "studio", "bright", { turn });
    const before = planOf(set);
    const { x, z } = onTurntable(0.2, -0.1, before.scale, turn);
    const moved = { ...set, products: [{ ...set.products[0], x: 30 + x, z: -20 + z }] };
    const after = planOf(moved, before.scale);
    expect(after.products[0].x - before.products[0].x).toBeCloseTo(0.2);
    expect(after.products[0].y - before.products[0].y).toBeCloseTo(-0.1);
  }
});

it("puts every lamp into words", () => {
  expect(lampInWords(lamp({ angle: -45, height: 40, distance: 1100, power: 90, size: 700, colour: "#ffd9a8" }))).toEqual(["Softbox, 70 cm", "45° to the left of the camera", "110 cm away, 40° above the table", "90 % power, colour #FFD9A8"]);
  expect(lampInWords(lamp({ angle: 0, on: false })).slice(1)).toEqual(["In front, beside the camera", "110 cm away, 45° above the table", "Switched off"]);
});

it("shows on which side a mug has its handle", () => {
  // 94 mm high: the handle's middle is 94 × 0.29 = 27.26 mm away from the wall, and it is 8.6 mm thick.
  const at = (turn: number, table: number) => planOf(staged([product("mug", { turn }), product("can", { x: 90 })], "studio", "bright", { turn: table })).products;
  const [mug, can] = at(0, 0);
  expect((mug.handle?.long ?? 0) / mug.width).toBeCloseTo((27.26 + 4.3) / 82);
  expect((mug.handle?.thick ?? 0) / mug.width).toBeCloseTo(8.6 / 82);
  expect(can.handle).toBeNull();
  // Turned by 90° on a table that has made a quarter turn as well, it points to the left, away from where it was.
  expect(at(90, 90)[0].turn).toBe(-180);
  expect(lightingPlan(staged([product("mug", { turn: 90 })], "studio"))).toMatch(/rotate\(-90\)" fill="#FFFFFF"[^>]*><rect x="0"/);
});

it("draws a plan that is sound XML in every language", () => {
  setDictionary("ar", { "Lighting plan": "مخطط <الإضاءة> & \"ب\"" });
  const svg = lightingPlan(staged([product("bottle"), product("box")], "arctic"));
  expect(svg).toContain("<title>مخطط &lt;الإضاءة&gt; &amp; &quot;ب&quot;</title>");
  expect(svg).toContain('direction="rtl"');
  expect(svg).not.toContain("NaN");
  // Every opened element is closed again.
  const open = [...svg.matchAll(/<([a-z]+)\b[^>]*?(\/?)>|<\/([a-z]+)>/gi)].reduce((depth, [, , empty, closed]) => depth + (closed ? -1 : empty ? 0 : 1), 0);
  expect(open).toBe(0);
});
