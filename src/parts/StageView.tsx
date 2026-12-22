"use client";
// A canvas on which the studio draws, with a still picture beneath it. The
// still gives way when the live picture is finished, or at the first touch.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Scene, Studio } from "@/stage/studio";
import { useLive } from "@/stage/use-live";

type Props = {
  scene: Scene | null;
  /** What the picture shows, for people who do not see it. */
  label: string;
  /** Somebody is working on it: show the live picture at once, however rough it still is. */
  touched?: boolean;
  goal?: number;
  className?: string;
  /** The still picture. */
  children?: ReactNode;
  onStudio?: (studio: Studio) => void;
  onFine?: () => void;
};

export function StageView({ scene, label, touched = false, goal, className = "", children, onStudio, onFine }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { state, trouble, begin } = useLive(canvas, scene, { goal, onStudio });
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (touched) begin();
  }, [touched, begin]);
  useEffect(() => {
    if (state !== "fine") return;
    setShown(true);
    onFine?.();
  }, [state, onFine]);
  const live = shown || (touched && state === "quick");
  return (
    <div className={`stage ${className}`} data-state={state} data-live={live || undefined}>
      {children}
      <canvas ref={canvas} role="img" aria-label={label} />
      {state === "failed" ? (
        <p className="stage-trouble" role="status">
          {trouble}
        </p>
      ) : null}
    </div>
  );
}
