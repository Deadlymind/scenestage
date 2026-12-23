import { expect, it } from "vitest";
import { view } from "@/stage/framing";
import { staged } from "@/stage/looks";
import { boundsOf } from "@/stage/measure";
import { areaOf, productAt, widest } from "@/stage/pick";
import { limits, product, seenFrom } from "@/stage/set";
import { addLamp, addProduct, copyProduct, isAt, keepAngle, nextNumber, removeAngle, removeProduct, returnProduct } from "./changes";

const empty = staged([], "studio");

it("puts new products next to the others, never into them", () => {
  let set = empty;
  for (const kind of ["bottle", "box", "can", "book", "mug", "phone", "vase"] as const) set = addProduct(set, product(kind));
  // The seventh found no room.
  expect(set.products).toHaveLength(limits.products);
  const places = set.products.map((one) => widest({ products: [{ ...one, x: 0 }] })).map(({ left, right }, index) => [set.products[index].x + left, set.products[index].x + right]);
  places.sort((a, b) => a[0] - b[0]);
  for (let index = 1; index < places.length; index++) expect(places[index][0]).toBeGreaterThanOrEqual(places[index - 1][1] - 0.01);
  const { left, right } = widest(set);
  expect(left + right).toBeCloseTo(0);
});

it("begins another row when the first one is full", () => {
  // In one row six models of 200 mm need 1270 mm. The table takes the middle of a product up to 400 mm away from its own.
  for (const size of [200, 260]) {
    let set = empty;
    for (let count = 0; count < limits.products; count++) set = addProduct(set, product("model", { file: "a", shape: [1, 0.6, 0.8], dims: { size } }));
    expect(set.products).toHaveLength(limits.products);
    set.products.forEach((one, index) => {
      expect(Math.max(Math.abs(one.x), Math.abs(one.z)), `place ${index} of ${size} mm`).toBeLessThanOrEqual(400);
      for (const other of set.products.slice(0, index)) {
        const apart = Math.abs(one.x - other.x) >= size || Math.abs(one.z - other.z) >= size * 0.8;
        expect(apart, `${size} mm: ${one.x} ${one.z} and ${other.x} ${other.z}`).toBe(true);
      }
    });
    // The last one stands behind the first and does not hide it.
    expect(set.products[5].z).toBeLessThan(set.products[0].z);
  }
});

it("counts the handle of a mug, on the side where it is", () => {
  const mug = product("mug");
  const { left, right } = widest({ products: [mug] });
  expect(left).toBeCloseTo(-mug.dims.width / 2);
  expect(right).toBeGreaterThan(mug.dims.width / 2 + 15);
  const turned = widest({ products: [{ ...mug, turn: 180 }] });
  expect(turned.left).toBeCloseTo(-right);
  expect(turned.right).toBeCloseTo(-left);
  // The frame around the chosen mug holds all of it, and no more.
  const set = staged([mug], "studio", "bright", { tilt: 0, lens: 135 });
  const area = areaOf(mug, set, view(set.camera, boundsOf(set), 1));
  expect((area.right - 0.5) / (0.5 - area.left)).toBeCloseTo(right / -left, 1);
});

it("copies a product without sharing its id", () => {
  const one = addProduct(empty, product("can", { body: "#FF0000" }));
  const twice = copyProduct(one, one.products[0].id);
  expect(twice?.set.products).toHaveLength(2);
  expect(twice?.set.products[1].body).toBe("#FF0000");
  expect(twice?.id).not.toBe(one.products[0].id);
  expect(copyProduct(one, "nobody")).toBeNull();
});

it("brings a product back to its old place, whatever happened since", () => {
  const set = staged([product("box", { id: "a" }), product("can", { id: "b" }), product("mug", { id: "c" })], "studio");
  const without = removeProduct(set, "b");
  expect(returnProduct(without, set.products[1], 1).products.map(({ id }) => id)).toEqual(["a", "b", "c"]);
  // Everything else was removed in the meantime.
  expect(returnProduct(empty, set.products[1], 1).products.map(({ id }) => id)).toEqual(["b"]);
  // It is back already, or there is no room.
  expect(returnProduct(set, set.products[1], 1).products).toHaveLength(3);
  const full = { ...set, products: Array.from({ length: limits.products }, (_, index) => product("can", { id: `full-${index}` })) };
  expect(returnProduct(full, set.products[1], 1).products).toHaveLength(limits.products);
});

it("adds lamps where there is none, up to the limit", () => {
  let set = { ...empty, lamps: [] as (typeof empty)["lamps"] };
  for (let count = 0; count < limits.lamps; count++) set = addLamp(set)?.set ?? set;
  expect(new Set(set.lamps.map(({ angle }) => angle)).size).toBe(limits.lamps);
  expect(addLamp(set)).toBeNull();
});

it("goes back to a kept angle, but keeps the colours of the light", () => {
  const kept = keepAngle({ ...empty, camera: { ...empty.camera, turn: 40, tilt: 30 } }, "Angle 1");
  const later = { ...kept, camera: { ...kept.camera, turn: 200, kelvin: 3000 } };
  expect(isAt(later.camera, kept.angles[0])).toBe(false);
  const back = seenFrom(later, kept.angles[0].camera);
  expect(isAt(back.camera, kept.angles[0])).toBe(true);
  expect(back.camera.kelvin).toBe(3000);
  expect(nextNumber(kept.angles)).toBe(2);
  expect(nextNumber(removeAngle(kept, kept.angles[0].id).angles)).toBe(1);
});

it("keeps an angle once, not twice", () => {
  const kept = keepAngle(empty, "Angle 1");
  expect(keepAngle(kept, "Angle 2").angles).toHaveLength(1);
  // The colours of the light are not part of an angle.
  expect(keepAngle({ ...kept, camera: { ...kept.camera, kelvin: 3000 } }, "Angle 2").angles).toHaveLength(1);
  expect(keepAngle({ ...kept, camera: { ...kept.camera, tilt: 31 } }, "Angle 2").angles).toHaveLength(2);
});

it("finds the product under the pointer, and the front one when two overlap", () => {
  const set = staged([product("box", { id: "back", z: -120 }), product("can", { id: "front", z: 80 })], "studio", "bright", { tilt: 10 });
  const eye = view(set.camera, boundsOf(set), 1);
  const front = areaOf(set.products[1], set, eye);
  expect(productAt(set, eye, (front.left + front.right) / 2, (front.top + front.bottom) / 2)?.id).toBe("front");
  const back = areaOf(set.products[0], set, eye);
  expect(productAt(set, eye, (back.left + back.right) / 2, back.top + 0.01)?.id).toBe("back");
  expect(productAt(set, eye, 0.01, 0.01)).toBeNull();
  // Half a turn later they have changed places.
  const turned = { ...set, camera: { ...set.camera, turn: 180 } };
  const there = areaOf(set.products[0], turned, eye);
  expect(productAt(turned, eye, (there.left + there.right) / 2, (there.top + there.bottom) / 2)?.id).toBe("back");
});
