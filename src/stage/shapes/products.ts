// Bottle, can, box, phone, book and mug, built from a few measurements.
import type { BufferGeometry } from "three";
import { Box3, CatmullRomCurve3, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { handle as handleOf } from "../measure";
import { clamp, type Kind } from "../set";
import { arc, box, curve, cutOut, lathe, outline, plate, type Point, rim, type Side } from "./geometry";

/** What a part is made of. The colours come from the product. */
export type Stuff = "body" | "trim" | "label" | "steel" | "black" | "crease" | "pages" | "glow" | "paint" | "leather" | "chrome" | "ivory" | "lens" | "signal";
export type Part = { stuff: Stuff; shape: BufferGeometry };

/** The sheet that is printed and laid around a product, in millimetres. */
export type Sheet = {
  width: number;
  height: number;
  /** The part one sees from the front: left, bottom, width, height. */
  front: readonly [number, number, number, number];
  /** It meets itself at the back. */
  closed: boolean;
  /** The label has paper of its own, or is printed straight onto the product. */
  own: boolean;
  /** Radius of its corners. */
  corner?: number;
};
export type Solid = { parts: Part[]; sheet: Sheet | null };
type Sizes = Record<string, number>;

const tau = Math.PI * 2;
const wrapped = (radius: number, height: number, share: number, own: boolean): Sheet => {
  const width = tau * radius;
  const front = width * share;
  return { width, height, front: [(width - front) / 2, 0, front, height], closed: true, own };
};

export function bottle({ height, width, neck, shoulder, cap, band }: Sizes): Solid {
  const r = width / 2;
  const top = Math.min(cap, height * 0.4);
  const thin = clamp(neck / 2, 5, r - 1);
  const slope = shoulder / 100;
  const end = height - top - 5;
  const tall = Math.min((r - thin) * (0.45 + 2 * slope) + 5, end * 0.62);
  const start = end - tall;
  const foot = Math.min(6, r * 0.2);
  const body = lathe([
    [[0, 3], [r - foot - 5, 3], [r - foot - 3, 1.2], [r - foot - 1, 0.15], [r - foot, 0]],
    arc(r - foot, foot, foot, -90, 0, 8),
    [[r, foot], [r, start]],
    curve([r, start], [r, start + tall * (0.66 - 0.2 * slope)], [thin, end - tall * (0.16 + 0.5 * slope)], [thin, end], 28),
    [[thin, end], [thin, end + 1.4], [thin + 1.6, end + 1.9], [thin + 2, end + 2.7], [thin + 1.6, end + 3.5], [thin, end + 4]],
    [[thin, end + 4], [thin, end + 6]],
  ]);
  const lid = thin + 2.8;
  const low = height - top;
  const parts: Part[] = [
    { stuff: "body", shape: body },
    { stuff: "trim", shape: lathe([[[thin - 0.5, low + 0.4], [lid - 0.4, low + 0.4]], [[lid - 0.4, low + 0.4], [lid, low + 0.9]], [[lid, low + 0.9], [lid, height - 1.6]]], 288, { count: 72, depth: 0.5 }) },
    { stuff: "trim", shape: lathe([arc(lid - 1.6, height - 1.6, 1.6, 0, 90, 6), [[lid - 1.6, height], [0, height]]]) },
  ];
  const room = start - foot - 5;
  const tallLabel = room * (band / 100);
  const lowest = foot + 2.5 + (room - tallLabel) / 2;
  parts.push({ stuff: "label", shape: lathe([[[r + 0.14, lowest], [r + 0.14, lowest + tallLabel]]]) });
  return { parts, sheet: wrapped(r, tallLabel, 0.31, true) };
}

export function can({ height, width }: Sizes): Solid {
  const r = width / 2;
  const h = height;
  const print = [
    curve([r * 0.85, 4.6], [r * 0.95, 6.6], [r, 9], [r, 13], 8),
    [[r, 13], [r, h - 15]] as Point[],
    curve([r, h - 15], [r, h - 9], [r * 0.87, h - 6.6], [r * 0.848, h - 3.2], 12),
  ];
  // The lid sits a little lower than the rim, as on every can.
  const steel = lathe([
    [[0, 9], [r * 0.5, 8.2], [r * 0.64, 4], [r * 0.69, 0.6], [r * 0.73, 0], [r * 0.77, 0.5], [r * 0.85, 4.6]],
    [[r * 0.848, h - 3.2], [r * 0.862, h - 2.9], [r * 0.886, h - 2.2], [r * 0.892, h - 1.2], [r * 0.884, h - 0.35], [r * 0.866, h], [r * 0.848, h - 0.3], [r * 0.836, h - 1.3], [r * 0.826, h - 4], [r * 0.806, h - 6.4], [r * 0.784, h - 6.6], [r * 0.766, h - 5.2], [r * 0.75, h - 4.6]],
    [[r * 0.75, h - 4.6], [0, h - 4.6]],
  ]);
  const lid = h - 4.6;
  const long = r * 0.4;
  const tab = cutOut(
    outline(long * 0.92, long * 1.9, long * 0.42, 8).map(({ at }) => [at[0], at[1] + long * 0.42] as const),
    [outline(long * 0.5, long * 0.62, long * 0.25, 6).map(({ at }) => [at[0], at[1] + long * 0.86] as const)],
    1,
  );
  tab.rotateX(0.05);
  tab.translate(0, lid + 0.7, 0);
  const rivet = lathe([[[2.6, lid], [2.6, lid + 2]], arc(1.9, lid + 2, 0.7, 0, 90, 4), [[1.9, lid + 2.7], [0, lid + 2.7]]], 32);
  const mouth = new TorusGeometry(r * 0.27, 0.32, 8, 48);
  mouth.rotateX(Math.PI / 2);
  mouth.scale(0.86, 1, 1);
  mouth.translate(0, lid + 0.05, r * 0.4);
  return {
    parts: [
      { stuff: "label", shape: lathe(print) },
      { stuff: "steel", shape: steel },
      { stuff: "steel", shape: tab },
      { stuff: "steel", shape: rivet },
      { stuff: "steel", shape: mouth },
    ],
    sheet: wrapped(r, h - 7.8, 0.31, false),
  };
}

export function carton({ width, height, depth }: Sizes): Solid {
  const edge = Math.min(1.1, width * 0.05, height * 0.05, depth * 0.05);
  const around = 2 * (width + depth);
  const strip = (side: Side) => (x: number, y: number, z: number) => {
    const from = side === 4 ? x : side === 0 ? width / 2 + (depth / 2 - z) : side === 1 ? -width / 2 - (depth / 2 - z) : width / 2 + depth + (width / 2 - x);
    return [0.5 + from / around, 0.5 + y / height] as const;
  };
  const sides = box(width, height, depth, edge, [0, 1, 4, 5], strip);
  sides.translate(0, height / 2, 0);
  const ends = box(width, height, depth, edge, [2, 3]);
  ends.translate(0, height / 2, 0);
  // The flap that is tucked in at the front.
  const flap = box(width - edge * 2 - 1.2, 0.12, 0.45, 0.05, [2, 4, 5]);
  flap.translate(0, height + 0.02, depth / 2 - edge - 0.5);
  return {
    parts: [
      { stuff: "label", shape: sides },
      { stuff: "body", shape: ends },
      { stuff: "crease", shape: flap },
    ],
    sheet: { width: around, height, front: [(around - width) / 2, 0, width, height], closed: true, own: false },
  };
}

/** Tips a product over its lower back edge and puts it back on the table and in the middle. */
function lean(parts: readonly Part[], degrees: number): void {
  if (!degrees) return;
  const all = new Box3();
  for (const { shape } of parts) {
    shape.rotateX((-degrees * Math.PI) / 180);
    shape.computeBoundingBox();
    if (shape.boundingBox) all.union(shape.boundingBox);
  }
  for (const { shape } of parts) shape.translate(0, -all.min.y, -(all.min.z + all.max.z) / 2);
}

export function phone({ height, width, depth, lean: tipped }: Sizes): Solid {
  const corner = width * 0.165;
  const d = depth / 2;
  const soft = Math.min(1.7, d * 0.6);
  const bezel = Math.min(3.3, width * 0.045);
  const parts: Part[] = [
    { stuff: "trim", shape: rim(width, height, corner, [[...arc(soft, d - soft, soft, 90, 180, 6).map(([x, z]) => [x, z] as const)], [[0, d - soft], [0, soft - d]], [...arc(soft, soft - d, soft, 180, 270, 6)]]) },
    { stuff: "black", shape: plate(width - soft * 2, height - soft * 2, corner - soft, d) },
    { stuff: "body", shape: plate(width - soft * 2, height - soft * 2, corner - soft, -d, true) },
    { stuff: "glow", shape: plate(width - bezel * 2, height - bezel * 2, corner - bezel, d + 0.04) },
  ];
  const island = plate(width * 0.25, width * 0.07, width * 0.035, d + 0.08);
  island.translate(0, height / 2 - bezel - width * 0.09, 0);
  parts.push({ stuff: "black", shape: island });
  // The cameras on the back, seen from behind on the left.
  const bump = width * 0.4;
  const [bx, by] = [width / 2 - bump / 2 - 3, height / 2 - bump / 2 - 3];
  const raised = [plate(bump - 1.4, bump - 1.4, bump * 0.24, -d - 1.5, true), rim(bump, bump, bump * 0.26, [[[0, -d], [0, -d - 0.9]], arc(0.7, -d - 0.8, 0.7, 180, 270, 4)])];
  for (const shape of raised) {
    shape.translate(bx, by, 0);
    parts.push({ stuff: "body", shape });
  }
  for (const [x, y] of [
    [-0.22, 0.22],
    [0.22, 0.22],
    [0, -0.2],
  ]) {
    const r = bump * 0.17;
    const ring = lathe([[[r + 0.8, 0], [r + 0.8, 1.1]], [[r + 0.8, 1.1], [r, 1.1]], [[r, 1.1], [r, 0.5]]], 40);
    const eye = lathe([arc(0, -r * 1.6, r * 2, 60, 90, 8)], 40);
    for (const [shape, stuff] of [
      [ring, "trim"],
      [eye, "lens"],
    ] as const) {
      shape.rotateX(-Math.PI / 2);
      shape.translate(bx + x * bump, by + y * bump, -d - 1.4);
      parts.push({ stuff, shape });
    }
  }
  for (const [side, y, long] of [
    [1, 0.16, 0.13],
    [-1, 0.2, 0.075],
    [-1, 0.09, 0.075],
  ]) {
    const button = box(1.2, height * long, depth * 0.34, 0.45);
    button.translate((side * width) / 2, height * y, 0);
    parts.push({ stuff: "trim", shape: button });
  }
  for (const { shape } of parts) shape.translate(0, height / 2, 0);
  lean(parts, tipped);
  const size = { width: width - bezel * 2, height: height - bezel * 2 };
  return { parts, sheet: { ...size, front: [0, 0, size.width, size.height], closed: false, own: true, corner: corner - bezel } };
}

export function book({ height, width, depth, lean: tipped }: Sizes): Solid {
  const board = Math.min(2.6, depth * 0.24);
  const hinge = Math.min(8, width * 0.07);
  const total = width * 2 + depth;
  const jacket = (side: Side) => (x: number, y: number, z: number) => {
    const from = side === 5 ? width / 2 - x : side === 1 ? width + (z + depth / 2) : width + depth + (x + width / 2);
    return [clamp(from / total, 0, 1), 0.5 + y / height] as const;
  };
  const parts: Part[] = [];
  const add = (stuff: Stuff, shape: BufferGeometry, x: number, y: number, z: number) => {
    shape.translate(x, y + height / 2, z);
    parts.push({ stuff, shape });
  };
  // The picture has to know where each piece lies on the jacket, so the pieces are drawn in place.
  const piece = (w: number, d: number, x: number, z: number, edge: number, only?: Side[]) => box(w, height, d, edge, only, (side) => (px, py, pz) => jacket(side)(px + x, py, pz + z));
  const face = depth / 2 - board / 2;
  for (const front of [1, -1]) {
    const z = front * face;
    const wide = width - hinge - board;
    const x = (hinge + board) / 2;
    add("label", piece(wide, board, x, z, 0.8), x, 0, z);
    add("label", piece(hinge + 1, board * 0.55, -width / 2 + board + hinge / 2, z - front * board * 0.16, 0.2, [front > 0 ? 4 : 5]), -width / 2 + board + hinge / 2, 0, z - front * board * 0.16);
  }
  add("label", piece(board, depth, -width / 2 + board / 2, 0, board * 0.48), -width / 2 + board / 2, 0, 0);
  const over = 3;
  const block = box(width - board - over, height - over * 2, depth - board * 2, 0.4, [0, 2, 3], (side) => (x, y, z) => (side === 0 ? [z / 10, y / 200] : [z / 10, x / 200]));
  add("pages", block, (board - over) / 2, 0, 0);
  lean(parts, tipped);
  return { parts, sheet: { width: total, height, front: [width + depth, 0, width, height], closed: false, own: false } };
}

export function mug({ height, width }: Sizes): Solid {
  const r = width / 2;
  const wall = 3.8;
  const lip = wall / 2;
  const body = lathe([
    [[0, 3.4], [r - 13, 3.4], [r - 11.6, 2.4], [r - 10.6, 0.5], [r - 9.6, 0], [r - 7, 0], [r - 5.4, 0.7]],
    curve([r - 5.4, 0.7], [r - 1.6, 3], [r, 6.4], [r, 12], 10),
    [[r, 12], [r, height - lip]],
    arc(r - lip, height - lip, lip, 0, 180, 10),
  ]);
  const inside = lathe([[[r - wall, height - lip], [r - wall, 18]], curve([r - wall, 18], [r - wall, 9], [r - wall - 5, 6], [r - wall - 14, 6], 10), [[r - wall - 14, 6], [0, 6]]]);
  const [low, high] = [height * 0.2, height * 0.82];
  const reach = handleOf(height);
  const path = new CatmullRomCurve3(
    [
      [r - 2, high],
      [r + reach * 0.5, high + 1],
      [r + reach * 0.94, high - height * 0.09],
      [r + reach, height * 0.52],
      [r + reach * 0.82, low + height * 0.1],
      [r + reach * 0.42, low + 1],
      [r - 2, low - 2],
    ].map(([x, y]) => new Vector3(x, y, 0)),
  );
  const handle = new TubeGeometry(path, 72, 4.3, 20, false);
  handle.scale(1, 1, 1.5);
  const [from, to] = [height * 0.16, height - lip - 3];
  const parts: Part[] = [
    { stuff: "body", shape: body },
    { stuff: "trim", shape: inside },
    { stuff: "body", shape: handle },
    { stuff: "label", shape: lathe([[[r + 0.05, from], [r + 0.05, to]]]) },
  ];
  return { parts, sheet: wrapped(r, to - from, 0.31, false) };
}

export const solids: Partial<Record<Kind, (sizes: Sizes) => Solid>> = { bottle, can, box: carton, phone, book, mug };
