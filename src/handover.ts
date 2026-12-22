// Takes a set from one page into the studio. It goes through the storage of
// this browser, so it also arrives when the studio opens in another tab.
import { readKey, removeKey, writeKey } from "@/kit";
import { readSet, type StageSet } from "@/stage/set";

export const handoverKey = "scenestage-handover";
export type Task = "film" | "page" | "list";
type Handover = { set: StageSet; task?: Task };

/** Where the browser stores nothing, the set travels in memory. That works within this tab. */
let carried: Handover | null = null;

export async function handOver(set: StageSet, task?: Task): Promise<void> {
  carried = null;
  await writeKey(handoverKey, { set, task } satisfies Handover).catch(() => {
    carried = { set, task };
  });
}

/** Gives back what another page left here, once. */
export async function takeOver(): Promise<Handover | null> {
  const found = (await readKey<Handover>(handoverKey).catch(() => undefined)) ?? carried;
  carried = null;
  if (!found) return null;
  await removeKey(handoverKey).catch(() => undefined);
  const set = readSet(found.set);
  return set && { set, task: found.task };
}
