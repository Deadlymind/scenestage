"use client";
// A slider with its number beside it, and the number alone.
import { type CSSProperties, useId, useState } from "react";
import { clamp } from "@/stage/set";
import "./range.css";

const places = (step: number) => (step >= 1 ? 0 : step >= 0.1 ? 1 : 2);
const tidy = (value: number, step: number) => Number(value.toFixed(places(step)));

type Numeric = { value: number; min: number; max: number; step?: number; unit?: string; onChange: (value: number) => void };

/** A number that may be half typed: it counts as soon as it makes sense, and is put right when the field is left. */
export function NumberField({ value, min, max, step = 1, unit = "", onChange, label, id }: Numeric & { label: string; id?: string }) {
  const [typed, setTyped] = useState<string | null>(null);
  const finish = () => {
    if (typed !== null) {
      const number = Number.parseFloat(typed);
      if (Number.isFinite(number)) onChange(clamp(tidy(number, step), min, max));
    }
    setTyped(null);
  };
  return (
    <span className="number">
      <input
        id={id}
        type="number"
        inputMode={min < 0 ? "text" : step < 1 ? "decimal" : "numeric"}
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={typed ?? tidy(value, step)}
        onChange={(event) => {
          setTyped(event.target.value);
          const number = event.target.valueAsNumber;
          if (Number.isFinite(number) && number >= min && number <= max) onChange(tidy(number, step));
        }}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") finish();
        }}
      />
      {unit ? (
        <span aria-hidden="true" translate="no">
          {unit}
        </span>
      ) : null}
    </span>
  );
}

export function Range({ name, track, ...given }: Numeric & { name: string; /** A colour scale that shows what the slider does. */ track?: string }) {
  const id = useId();
  const { value, min, max, step = 1, unit = "", onChange } = given;
  return (
    <div className="range" style={{ "--share": (clamp(value, min, max) - min) / (max - min), "--track": track } as CSSProperties} data-track={track ? "" : undefined}>
      <label htmlFor={id}>{name}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={`${tidy(value, step)} ${unit}`.trim()} onChange={(event) => onChange(event.target.valueAsNumber)} />
      <NumberField {...given} label={name} />
    </div>
  );
}
