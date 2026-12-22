"use client";
// The controls of the studio: a slider with its number, a row of choices, a colour and a switch.
import { type CSSProperties, type ReactNode, useId, useState } from "react";
import { clamp } from "@/stage/set";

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

export type Option<T extends string> = { id: T; name: string; icon?: ReactNode };
/** One of a few. With pictures, the names go below them. */
export function Choice<T extends string>({ label, options, value, onChange, className = "" }: { label: string; options: readonly Option<T>[]; value: T; onChange: (value: T) => void; className?: string }) {
  const name = useId();
  return (
    <fieldset className={`choice ${className}`}>
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.id}>
            <input type="radio" name={name} value={option.id} checked={option.id === value} onChange={() => onChange(option.id)} />
            {option.icon}
            <span>{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const complete = (text: string): string | null => {
  const plain = text.trim().replace(/^#?/, "#");
  if (/^#[0-9a-f]{6}$/i.test(plain)) return plain.toUpperCase();
  return /^#[0-9a-f]{3}$/i.test(plain) ? `#${[...plain.slice(1)].map((digit) => digit + digit).join("")}`.toUpperCase() : null;
};

/** Finished colours to choose from, then the picker and the exact value. */
export function Colour({ name, value, onChange, swatches }: { name: string; value: string; onChange: (value: string) => void; swatches?: readonly (readonly [colour: string, name: string])[] }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="colour">
      <label htmlFor={id}>{name}</label>
      <span className="colour-well">
        <input id={id} type="color" value={value.toLowerCase()} onChange={(event) => onChange(event.target.value.toUpperCase())} />
        <input
          type="text"
          aria-label={name}
          translate="no"
          spellCheck={false}
          maxLength={7}
          value={typed ?? value.toUpperCase()}
          onChange={(event) => {
            setTyped(event.target.value);
            const colour = event.target.value.length > 5 ? complete(event.target.value) : null;
            if (colour) onChange(colour);
          }}
          onBlur={() => {
            const colour = typed === null ? null : complete(typed);
            if (colour) onChange(colour);
            setTyped(null);
          }}
        />
      </span>
      {swatches ? (
        <span className="swatches">
          {swatches.map(([colour, called]) => (
            <button key={colour} type="button" style={{ background: colour }} aria-label={called} title={called} aria-pressed={colour.toUpperCase() === value.toUpperCase()} onClick={() => onChange(colour)} />
          ))}
        </span>
      ) : null}
    </div>
  );
}

export function Switch({ name, checked, onChange }: { name: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch">
      <span>{name}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

/** Things that belong together, under a heading. */
export function Group({ title, children, tools }: { title: string; children: ReactNode; tools?: ReactNode }) {
  return (
    <section className="group">
      <header>
        <h3>{title}</h3>
        {tools}
      </header>
      {children}
    </section>
  );
}
