"use client";
import { useSyncExternalStore } from "react";

/** The studio has its side panel from here on, below that it is stacked. The style sheet has the same number. */
const query = "(min-width: 900px)";
const listen = (listener: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};
/** Pages are built as if the window was wide. */
export const useWide = (): boolean =>
  useSyncExternalStore(
    listen,
    () => window.matchMedia(query).matches,
    () => true,
  );
