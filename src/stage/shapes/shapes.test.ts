import { Box3, Vector2, Vector3 } from "three";
import { expect, it } from "vitest";
import { sizeOf } from "../measure";
import { product, samples, shapes } from "../set";
import { type Solid, solids } from "./products";
import { sample } from "./samples";

function check(solid: Solid, name: string): Vector3 {
  const all = new Box3();
  for (const { shape, stuff } of solid.parts) {
    const at = shape.getAttribute("position");
    const facing = shape.getAttribute("normal");
    const index = shape.index;
    expect(index, `${name} ${stuff} has triangles`).not.toBeNull();
    if (!index) continue;
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let wrong = 0;
    for (let corner = 0; corner < index.count; corner += 3) {
      a.fromBufferAttribute(at, index.getX(corner));
      b.fromBufferAttribute(at, index.getX(corner + 1));
      c.fromBufferAttribute(at, index.getX(corner + 2));
      n.fromBufferAttribute(facing, index.getX(corner));
      expect(Number.isFinite(a.x + a.y + a.z)).toBe(true);
      const side = b.clone().sub(a).cross(c.clone().sub(a));
      // Very thin triangles say nothing about their side.
      if (side.length() > 1e-3 && side.normalize().dot(n) < -0.2) wrong++;
    }
    expect(wrong, `${name} ${stuff} shows its outside`).toBe(0);
    shape.computeBoundingBox();
    if (shape.boundingBox) all.union(shape.boundingBox);
  }
  expect(all.min.y, `${name} stands on the table`).toBeCloseTo(0, 0);
  return all.getSize(new Vector3());
}

it("builds every shape in the size that was asked for", () => {
  for (const kind of shapes) {
    const one = product(kind);
    const size = check(solids[kind]?.(one.dims) as Solid, kind);
    const wanted = sizeOf(one);
    expect(Math.abs(size.y - wanted.height), `height of the ${kind}`).toBeLessThan(2.5);
    // The keys of a phone stand out by 0.6 mm on both sides.
    expect(Math.abs(size.x - wanted.width), `width of the ${kind}`).toBeLessThan(1.3);
  }
});

it("prints every label true to size", () => {
  for (const kind of shapes) {
    const one = product(kind);
    const { parts, sheet } = solids[kind]?.(one.dims) ?? {};
    if (!parts || !sheet) throw new Error(`the ${kind} has no sheet`);
    const round = kind === "bottle" || kind === "can" || kind === "mug";
    let checked = 0;
    for (const { shape, stuff } of parts) {
      if (stuff !== "label" && stuff !== "glow") continue;
      const [at, uv, facing, index] = [shape.getAttribute("position"), shape.getAttribute("uv"), shape.getAttribute("normal"), shape.index];
      if (!index) throw new Error("no triangles");
      for (let corner = 0; corner < index.count; corner += 3) {
        const ids = [0, 1, 2].map((step) => index.getX(corner + step));
        const out = new Vector3().fromBufferAttribute(facing, ids[0]);
        // The upper edges of a book and the inside of its spine carry the colour of the cover, not a piece of the picture.
        if (!round && (Math.abs(out.y) > 0.5 || (kind === "book" && out.x > 0.5))) continue;
        for (const [from, to] of [[0, 1], [1, 2], [2, 0]]) {
          const [a, b] = [from, to].map((step) => new Vector3().fromBufferAttribute(at, ids[step]));
          const [p, q] = [from, to].map((step) => new Vector2(uv.getX(ids[step]), uv.getY(ids[step])));
          const real = a.distanceTo(b);
          // Up and down along a round product, also where it bends. Around it, only where it is widest: at its neck a can gathers the print.
          const upwards = Math.abs(p.x - q.x) < 1e-6;
          const widest = Math.abs(a.y - b.y) < 1e-6 && Math.hypot(a.x, a.z) > one.dims.width / 2 - 0.01;
          if (round ? !(upwards || widest) || real < 0.2 : real < 10) continue;
          const printed = Math.hypot((p.x - q.x) * sheet.width, (p.y - q.y) * sheet.height);
          expect(printed / real, `${kind}: ${real.toFixed(1)} mm`).toBeCloseTo(1, 2);
          checked++;
        }
      }
    }
    expect(checked, kind).toBeGreaterThan(5);
  }
});

it("says how wide a mug is with its handle", () => {
  // Half of the handle's 8.6 mm lies outside of its middle line, which is 27.3 mm away from the wall.
  const mug = product("mug");
  expect(sizeOf(mug).width).toBeCloseTo(82 + 94 * 0.29 + 4.3, 5);
  expect(Math.round(check(solids.mug?.(mug.dims) as Solid, "mug").x)).toBe(114);
});

it("builds shapes at the ends of their ranges too", () => {
  check(solids.bottle?.({ height: 90, width: 120, neck: 70, shoulder: 0, cap: 70, band: 20 }) as Solid, "flat bottle");
  check(solids.bottle?.({ height: 330, width: 36, neck: 14, shoulder: 100, cap: 8, band: 100 }) as Solid, "thin bottle");
  check(solids.box?.({ width: 20, height: 12, depth: 8 }) as Solid, "small box");
  check(solids.phone?.({ height: 280, width: 54, depth: 5, lean: 90 }) as Solid, "lying phone");
  check(solids.book?.({ height: 90, width: 70, depth: 6, lean: 45 }) as Solid, "thin book");
  check(solids.mug?.({ height: 60, width: 58 }) as Solid, "small mug");
});

it("builds the sample products", () => {
  for (const kind of samples) {
    const size = check(sample(kind, 200), kind);
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(200, -1);
  }
});
