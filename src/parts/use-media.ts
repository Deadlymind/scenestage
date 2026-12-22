"use client";
import { useCallback, useSyncExternalStore } from "react";

/** Whether the window matches a media query. Pages are built as if it did. */
export function useMedia(query: string): boolean {
  const listen = useCallback(
    (listener: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    [query],
  );
  return useSyncExternalStore(
    listen,
    () => window.matchMedia(query).matches,
    () => true,
  );
}
/** The studio has its side panel from here on, below that it is stacked. The style sheet has the same number. */
export const useWide = (): boolean => useMedia("(min-width: 900px)");
