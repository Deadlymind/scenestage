// The products on the home page.
import { type Product, product, shapes } from "@/stage/set";

export const trio: readonly Product[] = [
  product("box", { id: "box", x: -62, z: -36, turn: 22 }),
  product("bottle", { id: "bottle", x: 4, z: 0 }),
  product("can", { id: "can", x: 66, z: 40, turn: -10 }),
];

/** All six shapes next to each other, on a table that is seen a little from above. */
const places: Record<(typeof shapes)[number], { x: number; turn: number }> = {
  book: { x: -262, turn: 14 },
  bottle: { x: -134, turn: 0 },
  box: { x: -26, turn: 12 },
  phone: { x: 88, turn: -14 },
  can: { x: 178, turn: 0 },
  mug: { x: 274, turn: -24 },
};
export const lineup: readonly Product[] = (Object.keys(places) as (typeof shapes)[number][]).map((kind) => product(kind, { id: `row-${kind}`, ...places[kind], dims: kind === "phone" ? { lean: 10 } : {} }));

export const pair: readonly Product[] = [
  product("book", { id: "turn-book", x: -24, z: -30, turn: 0 }),
  product("mug", { id: "turn-mug", x: 40, z: 62, turn: -30 }),
];
