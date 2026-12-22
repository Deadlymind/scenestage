import { expect, it } from "vitest";
import { readSet, type StageSet } from "@/stage/set";
import { lessons, steps } from "./lessons";

/** What arrives in the studio when the set is taken there. */
const arrived = (set: StageSet) => readSet(JSON.parse(JSON.stringify(set)));

it("makes sets that the studio takes over as they are", () => {
  for (const room of ["bright", "dark"] as const) {
    for (const { id, set } of steps) expect(arrived(set(room)), id).toEqual(set(room));
    for (const { id, set, dial } of lessons) for (const value of [dial.min, dial.start, dial.max]) expect(arrived(set(value, room)), `${id} at ${value}`).toEqual(set(value, room));
  }
});

it("changes nothing but the lamps in a lesson", () => {
  for (const { id, set, dial } of lessons) {
    const { lamps, ...rest } = set(dial.min, "bright");
    const { lamps: moved, ...same } = set(dial.max, "bright");
    expect(same, id).toEqual(rest);
    expect(moved, id).not.toEqual(lamps);
  }
});
