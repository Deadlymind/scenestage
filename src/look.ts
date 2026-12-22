"use client";
// The look the visitor has chosen colours every page. It stands as an
// attribute on <html>, where the style sheet picks it up.
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { lookKey } from "@/look-script";
import type { LookId, RoomLight } from "@/stage/set";

const changed = "scenestage-look";
const first: LookId = "arctic";

const read = (): LookId => (document.documentElement.dataset.look as LookId | undefined) ?? first;
const listen = (listener: () => void) => {
  window.addEventListener(changed, listener);
  return () => window.removeEventListener(changed, listener);
};

export function setLook(id: LookId): void {
  if (read() === id) return;
  document.documentElement.dataset.look = id;
  try {
    localStorage.setItem(lookKey, id);
  } catch {
    // Then the choice lasts as long as the page.
  }
  window.dispatchEvent(new Event(changed));
}
export function forgetLook(): void {
  setLook(first);
  try {
    localStorage.removeItem(lookKey);
  } catch {
    // Nothing was kept.
  }
}

export function useLook(): LookId {
  return useSyncExternalStore(listen, read, () => first);
}

const never = () => () => undefined;
/** Whether the page has reached the browser. Before that, nobody knows the theme. */
export const useArrived = (): boolean => useSyncExternalStore(never, () => true, () => false);

/** The dark theme is a studio with the ceiling light off. */
export function useRoom(): { room: RoomLight; ready: boolean } {
  const { resolvedTheme } = useTheme();
  const ready = useArrived();
  return { room: ready && resolvedTheme === "dark" ? "dark" : "bright", ready };
}

