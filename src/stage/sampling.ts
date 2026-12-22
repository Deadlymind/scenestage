// A picture is the average of many quick ones. Between them the lamps move
// over their own size, the light from above comes from another side, the eye
// moves over the opening of the lens and the grid of pixels shifts a little.
// That makes soft shadows, contact shadows, depth of field and smooth edges.
// These sequences spread the moves evenly, however many pictures are taken.

const plastic = 1.324717957244746;
const a1 = 1 / plastic;
const a2 = 1 / (plastic * plastic);
const share = (value: number) => value - Math.floor(value);

// Each use of the sequence walks through the same points in another order, so
// that the moves do not march in step.
const orders = [0, 21, 10, 31, 5, 26, 15, 18, 12];

/** Point number `index` of a well spread sequence in the unit square. */
export function spread(index: number, use = 0): readonly [number, number] {
  const place = (index ^ (orders[use % orders.length] ?? 0)) + 1;
  return [share(0.5 + place * a1 + use * 0.137), share(0.5 + place * a2 + use * 0.291)];
}

/** The unit square laid over a disc without squeezing it. */
export function disc([u, v]: readonly [number, number]): readonly [number, number] {
  const x = u * 2 - 1;
  const y = v * 2 - 1;
  if (x === 0 && y === 0) return [0, 0];
  const [r, turn] = Math.abs(x) > Math.abs(y) ? [x, (Math.PI / 4) * (y / x)] : [y, Math.PI / 2 - (Math.PI / 4) * (x / y)];
  return [r * Math.cos(turn), r * Math.sin(turn)];
}

/** A direction from the upper half of the sky, every one equally likely. */
export function sky([u, v]: readonly [number, number], lowest = 0.05): readonly [number, number, number] {
  const y = lowest + (1 - lowest) * u;
  const r = Math.sqrt(1 - y * y);
  return [r * Math.sin(v * Math.PI * 2), y, r * Math.cos(v * Math.PI * 2)];
}

export type Moves = {
  /** Shift of the pixel grid, in pixels, from -0.5 to 0.5. */
  pixel: readonly [number, number];
  /** Place in the opening of the lens, on the unit disc. */
  lens: readonly [number, number];
  /** Place on each lamp, from -1 to 1. */
  lamps: readonly (readonly [number, number])[];
  sky: readonly [number, number, number];
  /** Spread of the mirror picture in a polished floor, on the unit disc. */
  gloss: readonly [number, number];
};

export function moves(index: number, lamps: number): Moves {
  const [px, py] = spread(index, 0);
  return {
    pixel: [px - 0.5, py - 0.5],
    lens: disc(spread(index, 1)),
    sky: sky(spread(index, 2)),
    gloss: disc(spread(index, 3)),
    lamps: Array.from({ length: lamps }, (_, lamp) => {
      const [u, v] = spread(index, 4 + lamp);
      return [u * 2 - 1, v * 2 - 1] as const;
    }),
  };
}
