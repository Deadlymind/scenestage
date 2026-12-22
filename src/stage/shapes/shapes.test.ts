import { Box3, Vector3 } from "three";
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
    expect(Math.abs(size.x - wanted.width), `width of the ${kind}`).toBeLessThan(6);
  }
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
