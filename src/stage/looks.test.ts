import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { balance, linear, lit, room, seen } from "./light";
import { light, looks, staged } from "./looks";
import { boundsOf } from "./measure";
import { type LookId, lookIds, product, readSet, type StageSet } from "./set";

const luminance = (hex: string) => {
  const [r, g, b] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((one, two) => two - one);
  return (light + 0.05) / (dark + 0.05);
};
const css = readFileSync("src/app/globals.css", "utf8");
/** The four colours that the style sheet gives a look. */
const written = (id: LookId, dark: boolean) => {
  const start = dark ? `.dark [data-look="${id}"] {` : `[data-look="${id}"] {`;
  const from = dark ? css.indexOf(start) : css.search(new RegExp(`^\\[data-look="${id}"\\] \\{`, "m"));
  const block = css.slice(from, css.indexOf("}", from));
  return Object.fromEntries([...block.matchAll(/--(paper|ink|gel|on): (#[0-9a-f]{6})/g)].map(([, name, value]) => [name, value.toUpperCase()]));
};

it("gives the pages the colours of the set", () => {
  for (const id of lookIds)
    for (const room of ["bright", "dark"] as const) expect(written(id, room === "dark"), `${id} in a ${room} room`).toEqual(looks[id].page[room]);
});

it("can be read in every look", () => {
  for (const id of lookIds)
    for (const { paper, ink, gel, on } of Object.values(looks[id].page)) {
      expect(contrast(ink, paper)).toBeGreaterThan(7);
      expect(contrast(on, gel)).toBeGreaterThan(4.5);
      expect(contrast(gel, paper)).toBeGreaterThan(3);
    }
});

/** How bright white paper on the table is in the photo, in front of the products and far from any shadow. */
function onTable(set: StageSet): number {
  const here = room(set, boundsOf(set));
  const gain = balance(set.camera.kelvin, set.camera.exposure);
  const sum = [...lit(here.beams, [0, 0, 1], [0, 1, 0])];
  const steps = 24;
  for (let up = 0; up < steps; up++)
    for (let turn = 0; turn < steps; turn++) {
      const y = (up + 0.5) / steps;
      const angle = ((turn + 0.5) / steps) * Math.PI * 2;
      const side = Math.sqrt(1 - y * y);
      seen(here, [side * Math.sin(angle), y, side * Math.cos(angle)]).forEach((light, at) => {
        sum[at] += (light * 2 * y) / (steps * steps);
      });
    }
  return 0.2126 * sum[0] * gain[0] + 0.7152 * sum[1] * gain[1] + 0.0722 * sum[2] * gain[2];
}

it("lights white paper in front of the products neither grey nor burnt out in a bright room", () => {
  for (const id of lookIds) {
    const bright = onTable(staged([product("bottle")], id));
    expect(bright, id).toBeGreaterThan(0.6);
    expect(bright, id).toBeLessThan(1.5);
  }
});

it("gives every lamp an id of its own, also after one was removed", () => {
  const set = staged([product("bottle")], "arctic");
  expect(set.lamps.map(({ id }) => id)).toEqual(["lamp-1", "lamp-2"]);
  const alone = { ...set, lamps: set.lamps.slice(1) };
  // The one that is left keeps its name, so it stays chosen.
  expect(light(alone, "mint").lamps.map(({ id }) => id)).toEqual(["lamp-2", "lamp-1"]);
  for (const id of lookIds) expect(new Set(light(alone, id).lamps.map((lamp) => lamp.id)).size).toBe(looks[id].recipe.bright.lamps.length);
});

it("makes sets that survive being stored", () => {
  for (const id of lookIds) {
    const set = staged([product("mug")], id, "dark");
    expect(readSet(JSON.parse(JSON.stringify(set)))).toEqual(set);
  }
});
