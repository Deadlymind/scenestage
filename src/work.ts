// What the studio keeps on this device, by name.
import { removeKey } from "@/kit";
import { handoverKey } from "@/handover";
import { forgetLook } from "@/look";
import { ownKey } from "@/look-script";
import { files } from "@/stage/files";
import { forgetOrders } from "@/studio/orders";
import { forgetOutput } from "@/studio/output";

export const draftKey = "scenestage-set";

/** Remembers whether there is a set of the visitor's own to come back to. */
export function rememberOwn(own: boolean): void {
  document.documentElement.toggleAttribute("data-own", own);
  try {
    if (own) localStorage.setItem(ownKey, "1");
    else localStorage.removeItem(ownKey);
  } catch {
    // Then the picture of the sample is there for a moment.
  }
}

/** Forgets the set, its files and every choice that was made for the next visit. */
export async function clearWork(): Promise<void> {
  await removeKey(draftKey);
  await removeKey(handoverKey);
  await files.tidy([], 0);
  rememberOwn(false);
  forgetLook();
  forgetOutput();
  forgetOrders();
}
