// How large products are, without building them.
import { type Bounds, unit } from "./framing";
import { clamp, type Product, type StageSet } from "./set";

export type Size = { width: number; height: number; depth: number };

const tipped = (width: number, height: number, depth: number, lean: number): Size => {
  const angle = (lean * Math.PI) / 180;
  return { width, height: height * Math.cos(angle) + depth * Math.sin(angle), depth: depth * Math.cos(angle) + height * Math.sin(angle) };
};
/** Proportions of the built-in models. */
export const proportions = { camera: [3.38, 2.24, 1.88], headset: [3.24, 2.9, 1.3], vase: [1.63, 2.505, 1.63] } as const;
/** How far the middle of a mug's handle reaches out, and how thick it is on both sides of that. */
export const handle = (height: number): number => clamp(height * 0.29, 20, 34);
export const grip = 4.3;

export function sizeOf(product: Product): Size {
  const { kind, dims } = product;
  const { width = 0, height = 0, depth = 0, lean = 0, size = 0 } = dims;
  if (kind === "bottle" || kind === "can") return { width, height, depth: width };
  if (kind === "box") return { width, height, depth };
  if (kind === "phone" || kind === "book") return tipped(width, height, depth, lean);
  if (kind === "mug") return { width: width + handle(height) + grip, height, depth: width };
  const [w, h, d] = kind === "model" ? product.shape : proportions[kind];
  const scale = size / Math.max(w, h, d);
  return { width: w * scale, height: h * scale, depth: d * scale };
}

export const isRound = (kind: Product["kind"]): boolean => kind === "bottle" || kind === "can" || kind === "vase";
/** How far a product reaches to the left and to the right of its place. The handle of a mug is on one side only. */
export function sidesOf(product: Product): readonly [left: number, right: number] {
  const { width } = sizeOf(product);
  const right = product.kind === "mug" ? width - product.dims.width / 2 : width / 2;
  return [right - width, right];
}

/** The upright cylinder around the turntable's axis that holds everything, whichever way it turns. */
export function boundsOf(set: Pick<StageSet, "products">): Bounds {
  let radius = 0;
  let height = 0;
  for (const product of set.products) {
    const size = sizeOf(product);
    height = Math.max(height, size.height);
    if (isRound(product.kind)) {
      radius = Math.max(radius, Math.hypot(product.x, product.z) + size.width / 2);
      continue;
    }
    const angle = (product.turn * Math.PI) / 180;
    for (const x of sidesOf(product))
      for (const z of [-size.depth / 2, size.depth / 2]) radius = Math.max(radius, Math.hypot(product.x + x * Math.cos(angle) + z * Math.sin(angle), product.z - x * Math.sin(angle) + z * Math.cos(angle)));
  }
  return { radius: Math.max(radius, 20) / unit, height: Math.max(height, 10) / unit };
}

/** The place of a product on the set after the turntable has moved, in units. */
export function standing(product: Product, turn: number): { x: number; z: number } {
  const angle = (turn * Math.PI) / 180;
  return { x: (product.x * Math.cos(angle) + product.z * Math.sin(angle)) / unit, z: (-product.x * Math.sin(angle) + product.z * Math.cos(angle)) / unit };
}
