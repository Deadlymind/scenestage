// How pictures leave the studio. The last choice is remembered on this device.
import { useSyncExternalStore } from "react";
import { longRange, type PictureKind, pictureKinds } from "@/stage/orders";
import { clamp } from "@/stage/set";

export type Output = { kind: PictureKind; long: number };
export const outputKey = "scenestage-output";
const first: Output = { kind: "png", long: 2400 };
let now: Output | null = null;
const listeners = new Set<() => void>();

function read(): Output {
  if (now) return now;
  now = first;
  try {
    const kept = JSON.parse(localStorage.getItem(outputKey) ?? "null") as Partial<Output> | null;
    if (kept && pictureKinds.includes(kept.kind as PictureKind) && Number.isFinite(kept.long)) now = { kind: kept.kind as PictureKind, long: clamp(Math.round(Number(kept.long)), ...longRange) };
  } catch {
    // Then it starts with the usual choice.
  }
  return now;
}
export function setOutput(next: Partial<Output>): void {
  now = { ...read(), ...next };
  try {
    localStorage.setItem(outputKey, JSON.stringify(now));
  } catch {
    // Then the choice lasts as long as the page.
  }
  for (const listener of listeners) listener();
}
export function forgetOutput(): void {
  now = first;
  try {
    localStorage.removeItem(outputKey);
  } catch {
    // Nothing was kept.
  }
  for (const listener of listeners) listener();
}
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useOutput = (): Output => useSyncExternalStore(listen, read, () => first);
