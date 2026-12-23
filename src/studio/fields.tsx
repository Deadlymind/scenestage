"use client";
// The controls of the studio: a row of choices, a colour and a switch. Sliders are in parts/range.tsx.
import { type CSSProperties, type ReactNode, useId, useState } from "react";
import "./fields.css";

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
        <span className="swatches" style={{ "--count": swatches.length } as CSSProperties}>
          {swatches.map(([colour, called]) => (
            <button key={colour} type="button" style={{ background: colour }} aria-label={called} title={called} aria-pressed={colour.toUpperCase() === value.toUpperCase()} onClick={() => onChange(colour)} />
          ))}
        </span>
      ) : null}
    </div>
  );
}

export function Switch({ name, checked, disabled, onChange }: { name: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch">
      <span>{name}</span>
      <input type="checkbox" role="switch" checked={checked} aria-checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

/** Things that belong together, under a heading. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
