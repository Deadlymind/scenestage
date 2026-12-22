// The products on the home page.
import { type Product, product, shapes } from "@/stage/set";

export const trio: readonly Product[] = [
  product("box", { id: "box", x: -76, z: -36, turn: 20, dims: { width: 88 } }),
  product("bottle", { id: "bottle", x: 4, z: 0 }),
  product("can", { id: "can", x: 66, z: 40, turn: -10 }),
];

/** All six shapes next to each other, so far apart that every name has a column of its own. */
const pitch = 160;
const row: readonly { kind: (typeof shapes)[number]; turn: number; x?: number }[] = [
  { kind: "book", turn: 14 },
  { kind: "bottle", turn: 0 },
  { kind: "box", turn: 12 },
  { kind: "phone", turn: -14 },
  { kind: "can", turn: 0 },
  // Its handle reaches out to the right.
  { kind: "mug", turn: -24, x: -12 },
];
export const lineup: readonly Product[] = row.map(({ kind, turn, x = 0 }, at) => product(kind, { id: `row-${kind}`, turn, x: (at - (row.length - 1) / 2) * pitch + x, dims: kind === "phone" ? { lean: 10 } : {} }));

export const pair: readonly Product[] = [
  product("book", { id: "turn-book", x: -24, z: -30, turn: 0 }),
  product("mug", { id: "turn-mug", x: 40, z: 62, turn: -30 }),
];
