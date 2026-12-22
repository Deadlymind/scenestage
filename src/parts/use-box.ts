"use client";
import { type RefObject, useEffect, useState } from "react";

export type Box = { left: number; top: number; width: number; height: number };
const same = (a: Box | null, b: Box) => a !== null && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;

/** Size of an element, and its place inside another one. Null until it is known. */
export function useBox(inner: RefObject<HTMLElement | null>, outer: RefObject<HTMLElement | null>): { box: Box; room: Box } | null {
  const [found, setFound] = useState<{ box: Box; room: Box } | null>(null);
  useEffect(() => {
    const [a, b] = [inner.current, outer.current];
    if (!a || !b) return;
    const measure = () => {
      const [one, all] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
      const box = { left: one.left - all.left, top: one.top - all.top, width: one.width, height: one.height };
      const room = { left: 0, top: 0, width: all.width, height: all.height };
      if (!room.width || !room.height) return;
      setFound((before) => (before && same(before.box, box) && same(before.room, room) ? before : { box, room }));
    };
    const ruler = new ResizeObserver(measure);
    ruler.observe(a);
    ruler.observe(b);
    // Another language moves things without changing their size.
    window.addEventListener("loadout-language", measure);
    measure();
    return () => {
      ruler.disconnect();
      window.removeEventListener("loadout-language", measure);
    };
  }, [inner, outer]);
  return found;
}
