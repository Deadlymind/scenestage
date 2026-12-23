// The printed sheet that goes around a product, unrolled, in millimetres.
// The builders of the shapes and the label editor share these measurements.
import { clamp, type Kind } from "./set";
import { curve, long, type Point } from "./shapes/lines";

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
type Sizes = Record<string, number>;

const wrapped = (radius: number, height: number, own: boolean): Sheet => {
  const width = 2 * Math.PI * radius;
  const front = width * 0.31;
  return { width, height, front: [(width - front) / 2, 0, front, height], closed: true, own };
};

/** Heights and radii along the side of a bottle. */
export function bottleSide({ height, width, neck, shoulder, cap, band }: Sizes) {
  const radius = width / 2;
  const top = Math.min(cap, height * 0.4);
  const thin = clamp(neck / 2, 5, radius - 1);
  const slope = shoulder / 100;
  const end = height - top - 5;
  const tall = Math.min((radius - thin) * (0.45 + 2 * slope) + 5, end * 0.62);
  const start = end - tall;
  const foot = Math.min(6, radius * 0.2);
  const room = start - foot - 5;
  const label = room * (band / 100);
  return { radius, top, thin, slope, end, tall, start, foot, label, lowest: foot + 2.5 + (room - label) / 2 };
}
/** The printed side of a can, from the bottom to the top: it goes in at the foot and at the neck. */
export function canSide({ height, width }: Sizes): Point[][] {
  const r = width / 2;
  return [
    curve([r * 0.85, 4.6], [r * 0.95, 6.6], [r, 9], [r, 13], 8),
    [
      [r, 13],
      [r, height - 15],
    ],
    curve([r, height - 15], [r, height - 9], [r * 0.87, height - 6.6], [r * 0.848, height - 3.2], 12),
  ];
}
/** The straight part of a mug that is printed. */
export const mugBand = (height: number): readonly [from: number, to: number] => [height * 0.16, height - 4.9];
/** The edge around the screen of a phone. */
export const bezel = (width: number): number => Math.min(3.3, width * 0.045);
export const phoneCorner = (width: number): number => width * 0.165;

/** The sheet of a product, or null for things without a label. */
export function sheetOf(kind: Kind, dims: Sizes): Sheet | null {
  const { width, height, depth } = dims;
  switch (kind) {
    case "bottle": {
      const { radius, label } = bottleSide(dims);
      return wrapped(radius, label, true);
    }
    case "can":
      // The paper follows the bends, so it is a little longer than the can is tall there.
      return wrapped(width / 2, canSide(dims).reduce((sum, line) => sum + long(line), 0), false);
    case "mug": {
      const [from, to] = mugBand(height);
      return wrapped(width / 2, to - from, false);
    }
    case "box": {
      const around = 2 * (width + depth);
      return { width: around, height, front: [(around - width) / 2, 0, width, height], closed: true, own: false };
    }
    case "phone": {
      const edge = bezel(width);
      const size = { width: width - edge * 2, height: height - edge * 2 };
      return { ...size, front: [0, 0, size.width, size.height], closed: false, own: true, corner: phoneCorner(width) - edge };
    }
    case "book":
      return { width: width * 2 + depth, height, front: [width + depth, 0, width, height], closed: false, own: false };
    default:
      return null;
  }
}
