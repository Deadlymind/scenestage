"use client";
import { type CSSProperties, useMemo, useState } from "react";
import { t } from "@/i18n";
import { useRoom } from "@/look";
import { NumberField } from "@/parts/range";
import { StageView } from "@/parts/StageView";
import { StudioLink } from "@/parts/StudioLink";
import { useLocale } from "@/use-locale";
import { lessons } from "./lessons";
import { Sketch } from "./Sketch";
import { stills } from "./Steps";

const aspect = 1.3;

/** One lamp, one control, and the picture that follows it. */
export function Lesson({ at }: { at: number }) {
  useLocale();
  const { id, look, title, text, picture, dial, set: build } = lessons[at];
  const { room, ready } = useRoom();
  const [value, setValue] = useState(dial.start);
  const set = useMemo(() => build(value, room), [build, value, room]);
  const scene = useMemo(() => (ready ? { set, aspect } : null), [set, ready]);
  return (
    <section className="lesson" data-look={look} data-lesson={id} aria-labelledby={`lesson-${id}`}>
      <div className="lesson-picture" dir="ltr">
        <StageView scene={scene} touched={value !== dial.start} label={t(picture)}>
          <div className="still still-fixed" style={stills(`lesson-${id}`)} aria-hidden="true" />
        </StageView>
      </div>
      <div className="lesson-words">
        <h2 id={`lesson-${id}`}>{title}</h2>
        <p>{text}</p>
        <div className={`dial ${dial.unit === "°" ? "dial-degrees" : ""}`}>
          <Sketch set={set} />
          <div className="range" style={{ "--share": (value - dial.min) / (dial.max - dial.min) } as CSSProperties}>
            <label htmlFor={`dial-${id}`}>{dial.name}</label>
            <NumberField label={t(dial.name)} unit={dial.unit} min={dial.min} max={dial.max} value={value} onChange={setValue} />
            <input id={`dial-${id}`} type="range" min={dial.min} max={dial.max} value={value} aria-valuetext={`${value} ${dial.unit}`} onChange={(event) => setValue(event.target.valueAsNumber)} />
          </div>
        </div>
        <StudioLink set={() => set} className="btn btn-main">
          Open this set in the studio
        </StudioLink>
      </div>
    </section>
  );
}
