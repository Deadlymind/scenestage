"use client";
import { t } from "@/i18n";
import { looks } from "@/stage/looks";
import { type LookId, lookIds } from "@/stage/set";
import { useLocale } from "@/use-locale";

/** The gel book: a strip of paper and a round of gel for each look. */
export function LookPicker({ name, value, onChange, className = "" }: { name: string; value: LookId | null; onChange: (id: LookId) => void; className?: string }) {
  useLocale();
  return (
    <fieldset className={`gels ${className}`}>
      <legend>Light and paper</legend>
      {lookIds.map((id) => (
        <label key={id} className="gel" data-look={id}>
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} aria-label={t(looks[id].name)} />
          <span className="gel-strip" aria-hidden="true" />
          <span className="gel-name" aria-hidden="true">
            {looks[id].name}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
