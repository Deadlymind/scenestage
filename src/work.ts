// What the studio keeps on this device, by name.
import { removeKey } from "@/kit";
import { handoverKey } from "@/handover";
import { forgetLook } from "@/look";
import { files } from "@/stage/files";
import { forgetOrders } from "@/studio/orders";
import { forgetOutput } from "@/studio/output";

export const draftKey = "scenestage-set";

/** Forgets the set, its files and every choice that was made for the next visit. */
export async function clearWork(): Promise<void> {
  await removeKey(draftKey);
  await removeKey(handoverKey);
  await files.tidy([], 0);
  forgetLook();
  forgetOutput();
  forgetOrders();
}
