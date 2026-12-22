"use client";
import { type CSSProperties, useMemo } from "react";
import { useRoom } from "@/look";
import { StageView } from "@/parts/StageView";
import { type Step, steps } from "./lessons";

/** The still pictures of a set that always has the same look. */
export const stills = (name: string) => ({ "--bright": `url("/stage/${name}.webp")`, "--dim": `url("/stage/${name}-dark.webp")` }) as CSSProperties;

const aspect = 2 / 3;
function Frame({ step }: { step: Step }) {
  const { room, ready } = useRoom();
  const scene = useMemo(() => (ready ? { set: step.set(room), aspect } : null), [step, room, ready]);
  return (
    <li className="step" data-step={step.id}>
      <StageView scene={scene} goal={24} label="">
        <div className="still still-fixed" style={stills(step.still)} aria-hidden="true" />
      </StageView>
      <div>
        <h2>{step.title}</h2>
        <p>{step.text}</p>
      </div>
    </li>
  );
}

/** One bottle on its way from the empty table to the picture. */
export function Steps() {
  return (
    <ol className="steps">
      {steps.map((step) => (
        <Frame key={step.id} step={step} />
      ))}
    </ol>
  );
}
