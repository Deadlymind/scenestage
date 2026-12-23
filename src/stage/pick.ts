// Finds the product under the pointer, without asking the graphics card.
import { project, unit, type View } from "./framing";
import { isRound, sidesOf, sizeOf, standing } from "./measure";
import type { Product, StageSet } from "./set";

export type Area = { left: number; top: number; right: number; bottom: number; depth: number };

/** The outline of a product on the table around its own place, after the table has turned. */
function outline(product: Product, table = 0): (readonly [x: number, z: number])[] {
  const [left, right] = sidesOf(product);
  const half = sizeOf(product).depth / 2;
  const angle = ((product.turn + table) * Math.PI) / 180;
  const turned = (x: number, z: number) => [x * Math.cos(angle) + z * Math.sin(angle), z * Math.cos(angle) - x * Math.sin(angle)] as const;
  if (!isRound(product.kind) && product.kind !== "mug") return [turned(left, -half), turned(left, half), turned(right, -half), turned(right, half)];
  const circle = Array.from({ length: 12 }, (_, step) => [Math.sin((step * Math.PI) / 6) * half, Math.cos((step * Math.PI) / 6) * half] as const);
  return product.kind === "mug" ? [...circle, turned(right, 0)] : circle;
}

/** The part of the picture that a product covers, in shares of its size. */
export function areaOf(product: Product, set: Pick<StageSet, "camera">, eye: View): Area {
  const { x, z } = standing(product, set.camera.turn);
  const top = sizeOf(product).height / unit;
  const area: Area = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9, depth: 0 };
  const edge = outline(product, set.camera.turn);
  for (const [a, b] of edge) {
    for (const y of [0, top]) {
      const at = project(eye, [x + a / unit, y, z + b / unit]);
      area.left = Math.min(area.left, at.x);
      area.right = Math.max(area.right, at.x);
      area.top = Math.min(area.top, at.y);
      area.bottom = Math.max(area.bottom, at.y);
      area.depth += at.depth / (edge.length * 2);
    }
  }
  return area;
}

/** The product at a place in the picture: the one in front, when they overlap. */
export function productAt(set: StageSet, eye: View, x: number, y: number): Product | null {
  let best: { product: Product; depth: number } | null = null;
  for (const product of set.products) {
    const { left, right, top, bottom, depth } = areaOf(product, set, eye);
    if (x < left || x > right || y < top || y > bottom) continue;
    if (!best || depth < best.depth) best = { product, depth };
  }
  return best?.product ?? null;
}

/** The part of the table a product stands on, in millimetres from the middle of the turntable. */
export type Spot = { left: number; right: number; back: number; front: number };
export function spotOf(product: Product): Spot {
  const all = outline(product);
  const [xs, zs] = [all.map(([x]) => product.x + x), all.map(([, z]) => product.z + z)];
  return { left: Math.min(...xs), right: Math.max(...xs), back: Math.min(...zs), front: Math.max(...zs) };
}
/** How far the products reach on the table, for finding a free place. There has to be one at least. */
export function widest(set: Pick<StageSet, "products">): Spot {
  const all = set.products.map(spotOf);
  return { left: Math.min(...all.map(({ left }) => left)), right: Math.max(...all.map(({ right }) => right)), back: Math.min(...all.map(({ back }) => back)), front: Math.max(...all.map(({ front }) => front)) };
}
