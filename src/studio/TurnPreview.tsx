"use client";
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from "react";
import { t } from "@/i18n";
import { type Mood, StageView } from "@/parts/StageView";
import { hasChip } from "@/stage/chip";
import { formats, full, type StageSet } from "@/stage/set";

type Props = {
  set: StageSet;
  seconds: number;
  way: 1 | -1;
  /** How many pictures one turn has, or 0 for smooth. */
  steps: number;
  running: boolean;
};

/** The product turning as it will in the film or on the page: just as fast, and in as many steps. It stands still where drawing is slow. */
export function TurnPreview({ set, seconds, way, steps, running }: Props) {
  const [share, setShare] = useState(0);
  const [{ mood, trouble }, setState] = useState<{ mood: Mood; trouble: string }>({ mood: "warming", trouble: "" });
  const onMood = useCallback((mood: Mood, trouble: string) => setState({ mood, trouble }), []);
  // All pictures come from one stage. While those of the film are taken, the preview has none.
  const why = mood === "live" ? "" : mood === "failed" ? trouble : running ? "The lamps are warming up." : "The preview waits until the pictures are taken.";
  useEffect(() => {
    if (!running || !hasChip() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = performance.now();
    const step = (time: number) => {
      const by = Math.min(0.1, (time - last) / 1000 / seconds);
      last = time;
      setShare((before) => (before + Math.max(0, by)) % 1);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [seconds, running]);
  const turn = way * 360 * (steps ? Math.floor(share * steps) / steps : share);
  const scene = useMemo(() => ({ set: { ...set, camera: { ...set.camera, turn: full(set.camera.turn + turn) } } }), [set, turn]);
  return (
    <div className="turn-preview" dir="ltr" style={{ "--ratio": formats[set.camera.format] } as CSSProperties}>
      <StageView scene={scene} touched goal={24} onMood={onMood} label={t("Preview of the turn")} />
      <p className="why" role="status">
        {why}
      </p>
    </div>
  );
}
