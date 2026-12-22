"use client";
// A canvas on which the studio draws, with a still picture beneath it. The
// still gives way when the live picture is finished, or at the first touch.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Scene, Studio } from "@/stage/studio";
import { useLive } from "@/stage/use-live";

/**
 * What a visitor can expect of a stage: it is being set up, it waits for a
 * hand, it answers to every touch, or this device cannot draw it.
 */
export type Mood = "warming" | "asleep" | "live" | "failed";
type Props = {
  scene: Scene | null;
  /** What the picture shows, for people who do not see it. Empty where a button around it says so. */
  label: string;
  /** Somebody is working on it: show the live picture at once, however rough it still is. */
  touched?: boolean;
  /** Somebody is about to: start, where a device would otherwise wait to be touched. */
  wanted?: boolean;
  /** Any sign of life on the page wakes it, where a device would otherwise wait to be touched. */
  alert?: boolean;
  goal?: number;
  className?: string;
  /** The still picture. */
  children?: ReactNode;
  onStudio?: (studio: Studio) => void;
  /** `trouble` says why it cannot be drawn, in words for the visitor. Whoever listens shows them; otherwise the stage does. */
  onMood?: (mood: Mood, trouble: string) => void;
};

export function StageView({ scene, label, touched = false, wanted = false, alert, goal, className = "", children, onStudio, onMood }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { state, trouble, begin } = useLive(canvas, scene, { goal, alert, onStudio });
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (touched || wanted) begin();
  }, [touched, wanted, begin]);
  useEffect(() => {
    if (state === "fine") setShown(true);
  }, [state]);
  const live = shown || (touched && state === "quick");
  const mood: Mood = state === "failed" || state === "asleep" ? state : live ? "live" : "warming";
  useEffect(() => onMood?.(mood, trouble), [mood, trouble, onMood]);
  return (
    <div className={`stage ${className}`} data-state={state} data-live={live || undefined}>
      {children}
      <canvas ref={canvas} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />
      {state === "failed" && touched && label && !onMood ? (
        <p className="why" role="status">
          {trouble}
        </p>
      ) : null}
    </div>
  );
}
