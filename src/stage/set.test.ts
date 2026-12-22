import { expect, it } from "vitest";
import { staged } from "./looks";
import { boundsOf, sizeOf } from "./measure";
import { around, dims, filesOf, full, kinds, limits, lookIds, newId, product, readSet, shapes } from "./set";

it("keeps angles in their range", () => {
  expect(around(190)).toBe(-170);
  expect(around(-540)).toBe(-180);
  expect(full(-30)).toBe(330);
  expect(full(720)).toBe(0);
});

it("never gives the same id twice", () => {
  const ids = Array.from({ length: 500 }, newId);
  expect(new Set(ids).size).toBe(500);
});

it("repairs what it reads instead of trusting it", () => {
  expect(readSet(null)).toBeNull();
  expect(readSet({ products: "many" })).toBeNull();
  const set = readSet({
    look: "neon",
    products: [
      { kind: "bottle", dims: { height: 1e9, width: "wide" }, body: "red", x: Number.NaN, label: { title: "x".repeat(999), size: -4 } },
      { kind: "spaceship" },
      { kind: "model" },
      ...Array.from({ length: 20 }, () => ({ kind: "can" })),
    ],
    lamps: [{ angle: 4000, power: -3, colour: "url(x)" }],
    camera: { zoom: 0, format: "7:3", stop: 3 },
    backdrop: { kind: "hole" },
    floor: { kind: "lava", shadows: 1 },
  });
  expect(set).not.toBeNull();
  if (!set) return;
  expect(set.look).toBe("arctic");
  expect(set.products).toHaveLength(limits.products);
  const [bottle] = set.products;
  expect(bottle.dims.height).toBe(330);
  expect(bottle.dims.width).toBe(66);
  expect(bottle.body).toBe("#F6F4EE");
  expect(bottle.x).toBe(0);
  expect(bottle.label.title).toHaveLength(80);
  expect(bottle.label.size).toBe(10);
  expect(set.lamps[0]).toMatchObject({ angle: 180, power: 0, colour: "#FFFFFF" });
  expect(set.camera).toMatchObject({ zoom: 40, format: "4:3", stop: 0 });
  expect(set.backdrop.kind).toBe("paper");
  expect(set.floor).toEqual({ kind: "matt", shadows: true });
});

it("gives back every finished light as it was stored", () => {
  for (const look of lookIds)
    for (const room of ["bright", "dark"] as const) {
      const set = staged(shapes.map((kind) => product(kind)), look, room);
      expect(readSet(JSON.parse(JSON.stringify(set))), `${look} in a ${room} room`).toEqual(set);
    }
});

it("knows which files a set needs, each one once", () => {
  const picture = { label: { art: "picture" as const, picture: "p1" } };
  const set = staged([product("box", picture), product("mug", picture), product("model", { file: "m1" })], "studio");
  expect(filesOf({ ...set, backdrop: { ...set.backdrop, picture: "b1" } }).sort()).toEqual(["b1", "m1", "p1"]);
});

it("gives every product a size that contains it", () => {
  for (const kind of kinds) {
    const one = product(kind);
    const { width, height, depth } = sizeOf(one);
    expect(Math.min(width, height, depth), kind).toBeGreaterThan(0);
    const bounds = boundsOf({ products: [one] });
    expect(bounds.height * 100).toBeCloseTo(Math.max(height, 10));
    expect(bounds.radius * 100).toBeGreaterThanOrEqual(Math.max(width, depth) / 2 - 0.01);
  }
  expect(boundsOf({ products: [] })).toEqual({ radius: 0.2, height: 0.1 });
});

it("starts every measurement inside its limits", () => {
  for (const kind of shapes) for (const { min, max, start } of dims[kind]) expect(start >= min && start <= max).toBe(true);
});
