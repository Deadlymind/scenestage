// Every change the studio can make to a set, as a function from one set to the next.
import { type Spot, spotOf, widest } from "@/stage/pick";
import { type Angle, around, type Backdrop, type Camera, clamp, type Floor, type Label, type Lamp, lamp, limits, newId, type Product, ranges, type StageSet } from "@/stage/set";

export const changeProduct = (set: StageSet, id: string, next: Partial<Product>): StageSet => ({ ...set, products: set.products.map((one) => (one.id === id ? { ...one, ...next } : one)) });
export const changeLabel = (set: StageSet, id: string, next: Partial<Label>): StageSet => ({ ...set, products: set.products.map((one) => (one.id === id ? { ...one, label: { ...one.label, ...next } } : one)) });
export const changeLamp = (set: StageSet, id: string, next: Partial<Lamp>): StageSet => ({ ...set, lamps: set.lamps.map((one) => (one.id === id ? { ...one, ...next } : one)) });
export const changeCamera = (set: StageSet, next: Partial<Camera>): StageSet => ({ ...set, camera: { ...set.camera, ...next } });
export const changeBackdrop = (set: StageSet, next: Partial<Backdrop>): StageSet => ({ ...set, backdrop: { ...set.backdrop, ...next } });
export const changeFloor = (set: StageSet, next: Partial<Floor>): StageSet => ({ ...set, floor: { ...set.floor, ...next } });

/** Space between two products that were not placed by hand. */
const gap = 14;
const { x: across, z: deep } = ranges.product;

/** How much of the table two products would share, in square millimetres. */
const shared = (a: Spot, b: Spot): number => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.front, b.front) - Math.max(a.back, b.back));

/** A place for a product when the row is full: free, near the middle, and rather behind the others than in front of them. */
function besideOthers(products: readonly Product[], product: Product): { x: number; z: number } {
  const others = products.map(spotOf);
  const own = spotOf({ ...product, x: 0, z: 0 });
  const step = 10;
  let best = { x: 0, z: 0, cost: Number.POSITIVE_INFINITY };
  for (let z = deep[0]; z <= deep[1]; z += step)
    for (let x = across[0]; x <= across[1]; x += step) {
      const spot = { left: own.left + x - gap / 2, right: own.right + x + gap / 2, back: own.back + z - gap / 2, front: own.front + z + gap / 2 };
      // Where no place is free, the one that takes the least from the others.
      const cost = others.reduce((sum, other) => sum + shared(spot, other), 0) * 1000 + Math.abs(x) + Math.abs(z) + (z > 0 ? 400 : 0);
      if (cost < best.cost) best = { x, z, cost };
    }
  return best;
}

/** Puts a product next to the others and moves the group back into the middle. When the row is full, it begins another one behind it. */
export function addProduct(set: StageSet, product: Product): StageSet {
  if (set.products.length >= limits.products) return set;
  if (!set.products.length) return { ...set, products: [{ ...product, x: 0, z: 0 }] };
  const group = widest(set);
  const own = widest({ products: [{ ...product, x: 0 }] });
  // On the side where there is less already.
  const x = group.right <= -group.left ? group.right + gap - own.left : group.left - gap - own.right;
  const row = [...set.products, { ...product, x, z: 0 }];
  const { left, right } = widest({ products: row });
  const middle = (left + right) / 2;
  const centred = row.map((one) => ({ ...one, x: one.x - middle }));
  if (centred.every((one) => one.x >= across[0] && one.x <= across[1])) return { ...set, products: centred };
  const all = [...set.products, { ...product, ...besideOthers(set.products, product) }];
  const reach = widest({ products: all });
  const [dx, dz] = [(reach.left + reach.right) / 2, (reach.back + reach.front) / 2];
  const moved = all.map((one) => ({ ...one, x: one.x - dx, z: one.z - dz }));
  const fits = moved.every((one) => one.x >= across[0] && one.x <= across[1] && one.z >= deep[0] && one.z <= deep[1]);
  return { ...set, products: fits ? moved : all };
}
export function copyProduct(set: StageSet, id: string): { set: StageSet; id: string } | null {
  const from = set.products.find((one) => one.id === id);
  if (!from || set.products.length >= limits.products) return null;
  const copy = { ...from, id: newId() };
  return { set: addProduct(set, copy), id: copy.id };
}
export const removeProduct = (set: StageSet, id: string): StageSet => ({ ...set, products: set.products.filter((one) => one.id !== id) });

/** A new lamp goes where the set gets the least light. */
export function addLamp(set: StageSet): { set: StageSet; id: string } | null {
  if (set.lamps.length >= limits.lamps) return null;
  const places = [-45, 60, 135, -135, 100, -100, 180, 15];
  const free = (angle: number) => Math.min(...set.lamps.map((one) => Math.abs(around(one.angle - angle))), 360);
  const angle = places.reduce((best, one) => (free(one) > free(best) + 1 ? one : best));
  const added = lamp({ angle, power: 80 });
  return { set: { ...set, lamps: [...set.lamps, added] }, id: added.id };
}
export const removeLamp = (set: StageSet, id: string): StageSet => ({ ...set, lamps: set.lamps.filter((one) => one.id !== id) });

/** Brings something back that was removed, at its old place, whatever has happened since. */
const returned = <T extends { id: string }>(list: readonly T[], item: T, at: number, most: number): readonly T[] => (list.length >= most || list.some(({ id }) => id === item.id) ? list : [...list.slice(0, at), item, ...list.slice(at)]);
export const returnProduct = (set: StageSet, item: Product, at: number): StageSet => ({ ...set, products: returned(set.products, item, at, limits.products) });
export const returnLamp = (set: StageSet, item: Lamp, at: number): StageSet => ({ ...set, lamps: returned(set.lamps, item, at, limits.lamps) });
export const returnAngle = (set: StageSet, item: Angle, at: number): StageSet => ({ ...set, angles: returned(set.angles, item, at, limits.angles) });

/** Whether the camera stands where it stood when this angle was kept. */
export const isAt = (now: Camera, { camera }: Angle): boolean => (["turn", "tilt", "zoom", "x", "y", "lens", "stop", "format"] as const).every((key) => (typeof now[key] === "number" ? Math.abs((now[key] as number) - (camera[key] as number)) < 0.05 : now[key] === camera[key]));
/** Keeps the place of the camera, once: from the same place there is only one picture. */
export const keepAngle = (set: StageSet, name: string): StageSet => (set.angles.length >= limits.angles || set.angles.some((angle) => isAt(set.camera, angle)) ? set : { ...set, angles: [...set.angles, { id: newId(), name, camera: set.camera }] });
export const removeAngle = (set: StageSet, id: string): StageSet => ({ ...set, angles: set.angles.filter((one) => one.id !== id) });
export const nameAngle = (set: StageSet, id: string, name: string): StageSet => ({ ...set, angles: set.angles.map((one) => (one.id === id ? { ...one, name } : one)) });

/** The lowest number that no angle has in its name yet. */
export function nextNumber(angles: readonly Angle[]): number {
  const used = new Set(angles.map(({ name }) => Number(/\d+/.exec(name)?.[0] ?? 0)));
  let number = 1;
  while (used.has(number)) number++;
  return number;
}
