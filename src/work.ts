// What the studio keeps on this device, by name.
import { removeKey } from "@/kit";
import { handoverKey } from "@/handover";
import { forgetLook } from "@/look";
import { files } from "@/stage/files";

export const draftKey = "scenestage-set";

export async function clearWork(): Promise<void> {
  await removeKey(draftKey);
  await removeKey(handoverKey);
  await files.tidy([], 0);
  forgetLook();
}
