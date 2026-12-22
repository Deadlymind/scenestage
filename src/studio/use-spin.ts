"use client";
// Turning by itself is a movement of its own. When it stops, it becomes one
// step that can be undone.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { full, type StageSet } from "@/stage/set";
import { changeCamera } from "./changes";

/** Degrees per millisecond: once around in eight seconds. */
const speed = 0.045;

export type Spin = {
  /** The set as it is seen now. */
  shown: StageSet;
  spinning: boolean;
  toggle: () => void;
  /** Stops it where it is, and gives back the set as it is seen now. */
  rest: () => StageSet;
  /** Stops it, because the camera is about to go somewhere else. */
  drop: () => void;
};

export function useSpin(set: StageSet, change: (next: StageSet) => void): Spin {
  const [by, setBy] = useState<number | null>(null);
  const spinning = by !== null;
  useEffect(() => {
    if (!spinning) return;
    let frame = 0;
    let last = performance.now();
    const step = (time: number) => {
      const gone = Math.min(60, Math.max(0, time - last)) * speed;
      last = time;
      setBy((before) => (before === null ? null : full(before + gone)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [spinning]);

  const now = useRef({ set, by });
  useEffect(() => {
    now.current = { set, by };
  });
  const shown = useMemo(() => (by === null ? set : changeCamera(set, { turn: full(set.camera.turn + by) })), [set, by]);
  const drop = useCallback(() => setBy(null), []);
  const rest = useCallback((): StageSet => {
    const { set: before, by: gone } = now.current;
    if (gone === null) return before;
    const next = changeCamera(before, { turn: full(before.camera.turn + gone) });
    change(next);
    setBy(null);
    now.current = { set: next, by: null };
    return next;
  }, [change]);
  const toggle = useCallback(() => {
    if (now.current.by === null) setBy(0);
    else rest();
  }, [rest]);
  return { shown, spinning, toggle, rest, drop };
}
