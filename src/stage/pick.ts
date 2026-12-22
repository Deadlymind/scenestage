// Finds the product under the pointer, without asking the graphics card.
import { project, unit, type View } from "./framing";
import { sizeOf, standing } from "./measure";
import type { Product, StageSet } from "./set";

export type Area = { left: number; top: number; right: number; bottom: number; depth: number };

/** The part of the picture that a product covers, in shares of its size. */
export function areaOf(product: Product, set: Pick<StageSet, "camera">, eye: View): Area {
  const size = sizeOf(product);
  const { x, z } = standing(product, set.camera.turn);
  const angle = ((product.turn + set.camera.turn) * Math.PI) / 180;
  const round = product.kind === "bottle" || product.kind === "can" || product.kind === "vase";
  const area: Area = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9, depth: 0 };
  const corners = round ? 12 : 4;
  for (let corner = 0; corner < corners; corner++) {
    const [a, b] = round ? [(Math.sin((corner / corners) * Math.PI * 2) * size.width) / 2, (Math.cos((corner / corners) * Math.PI * 2) * size.width) / 2] : [((corner % 2 ? 1 : -1) * size.width) / 2, ((corner < 2 ? 1 : -1) * size.depth) / 2];
    const px = x + (a * Math.cos(angle) + b * Math.sin(angle)) / unit;
    const pz = z + (-a * Math.sin(angle) + b * Math.cos(angle)) / unit;
    for (const y of [0, size.height / unit]) {
      const at = project(eye, [px, y, pz]);
      area.left = Math.min(area.left, at.x);
      area.right = Math.max(area.right, at.x);
      area.top = Math.min(area.top, at.y);
      area.bottom = Math.max(area.bottom, at.y);
      area.depth += at.depth / (corners * 2);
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

/** How far the products reach on the table, for finding a free place. */
export function widest(set: Pick<StageSet, "products">): { left: number; right: number } {
  let [left, right] = [0, 0];
  for (const product of set.products) {
    const { width, depth } = sizeOf(product);
    const angle = (product.turn * Math.PI) / 180;
    const half = (Math.abs(width * Math.cos(angle)) + Math.abs(depth * Math.sin(angle))) / 2;
    left = Math.min(left, product.x - half);
    right = Math.max(right, product.x + half);
  }
  return { left, right };
}
