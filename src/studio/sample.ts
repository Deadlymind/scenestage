// The set that is on the table before anybody has put something of their own there.
// The site has finished pictures of it, which stand in until the live one is ready.
import { trio } from "@/home/sets";
import { staged } from "@/stage/looks";
import { type LookId, readSet, type RoomLight, type StageSet } from "@/stage/set";

export const sample = (look: LookId, room: RoomLight): StageSet => staged(trio, look, room, { turn: 0, tilt: 11, lens: 62, format: "1:1" });

/** Both sets as they would be read from the storage, so that the order of their entries does not count. */
const both = (set: StageSet): [StageSet | null, StageSet | null] => [readSet(set), readSet(sample(set.look, set.room))];
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Whether a picture of the sample gives an idea of this set: the same products from the same height, whichever way they are turned. */
export function resembles(set: StageSet): boolean {
  const [one, other] = both(set);
  return one !== null && other !== null && same(one.products, other.products) && (["tilt", "zoom", "x", "y", "lens", "format"] as const).every((key) => one.camera[key] === other.camera[key]);
}
/** Whether there is nothing on this set that the picture of the sample does not show. */
export function isSample(set: StageSet): boolean {
  const [one, other] = both(set);
  return same(one && { ...one, angles: [] }, other);
}
