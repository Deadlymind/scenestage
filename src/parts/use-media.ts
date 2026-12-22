"use client";
import { useSyncExternalStore } from "react";

/** From this size on there is room for the plan and the gels beside the set. In a smaller window they are in the sheets of settings. The style sheets have the same numbers. */
const query = "(min-width: 900px) and (min-height: 500px)";
const listen = (listener: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};
/** Pages are built as if the window was large. */
export const useWide = (): boolean =>
  useSyncExternalStore(
    listen,
    () => window.matchMedia(query).matches,
    () => true,
  );
