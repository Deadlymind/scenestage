"use client";
import { useMemo } from "react";
import { t } from "@/i18n";
import { setLook, useLook, useRoom } from "@/look";
import { StageView } from "@/parts/StageView";
import { looks, staged } from "@/stage/looks";
import { full, type LookId, lookIds } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { trio } from "./sets";

/** The same products under six kinds of light, exposed one after another. */
export function ContactSheet({ turn }: { turn: number }) {
  useLocale();
  const look = useLook();
  return (
    <section className="contact" aria-labelledby="contact-title">
      <header className="section-head">
        <h2 id="contact-title">One set, six kinds of light</h2>
        <p>No photographer was here: these are the same three products, lit in six ways by the studio behind this page. Mark the one you like and the whole room changes with it.</p>
      </header>
      <fieldset className="film">
        <legend className="hidden">Light and paper</legend>
        {lookIds.map((id) => (
          <Frame key={id} id={id} turn={turn} chosen={look === id} />
        ))}
      </fieldset>
    </section>
  );
}

function Frame({ id, turn, chosen }: { id: LookId; turn: number; chosen: boolean }) {
  const { room, ready } = useRoom();
  const { name } = looks[id];
  const scene = useMemo(() => (ready ? { set: staged(trio, id, room, { turn: full(turn), tilt: 11, lens: 70, zoom: 104, format: "4:5" }) } : null), [id, room, turn, ready]);
  return (
    <label className="film-frame" data-look={id}>
      <input type="radio" name="contact-look" value={id} checked={chosen} onChange={() => setLook(id)} aria-label={t(name)} />
      <StageView scene={scene} goal={24} touched={turn !== 0} label={t("The set in the light “{name}”", { name: t(name) })}>
        <div className="still still-look" aria-hidden="true" />
      </StageView>
      <svg className="pencil" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true">
        <path d="M9 14 C 30 4, 74 5, 93 11 C 98 40, 96 88, 92 116 C 66 122, 28 121, 7 113 C 2 82, 4 38, 11 8" pathLength={1} />
      </svg>
      <span aria-hidden="true">{name}</span>
    </label>
  );
}
