"use client";
import { useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { useLook, useRoom } from "@/look";
import { arrow, drag } from "@/parts/drag";
import { StageView } from "@/parts/StageView";
import { StudioLink } from "@/parts/StudioLink";
import { project, view } from "@/stage/framing";
import { looks, staged } from "@/stage/looks";
import { boundsOf } from "@/stage/measure";
import { full, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { pair } from "./sets";

const aspect = 1.25;
const start = 28;
const bounds = boundsOf({ products: pair });
const [inside, outside] = [bounds.radius * 1.12, bounds.radius * 1.22];

/** A set in the colour of the gel, on a plate with engraved degrees. */
export function Turntable() {
  useLocale();
  const look = useLook();
  const { room, ready } = useRoom();
  const [turn, setTurn] = useState(start);
  const [touched, setTouched] = useState(false);
  const coasting = useRef(0);

  const set = useMemo<StageSet>(() => {
    const lit = staged(pair, look, room, { turn, tilt: 17, lens: 75, zoom: 92, y: 5 });
    const { gel } = looks[look].page[room];
    return { ...lit, backdrop: { ...lit.backdrop, paper: gel, light: 40 }, fill: 30, floor: { kind: "glossy", shadows: true }, camera: { ...lit.camera, kelvin: 6500 }, lamps: lit.lamps.map((lamp, index) => ({ ...lamp, colour: "#FFFFFF", beam: 150, power: index ? 90 : 105 })) };
  }, [look, room, turn]);
  const scene = useMemo(() => (ready ? { set, aspect } : null), [set, ready]);

  const move = (next: number) => {
    setTouched(true);
    setTurn(full(next));
  };
  // Let go in the middle of a movement and the plate runs on for a moment.
  const coast = (from: number, speed: number) => {
    if (Math.abs(speed) < 0.04 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const since = performance.now();
    const step = () => {
      const time = performance.now() - since;
      const gone = speed * 260 * (1 - Math.exp(-time / 260));
      move(from + gone);
      if (time < 1300) coasting.current = requestAnimationFrame(step);
    };
    coasting.current = requestAnimationFrame(step);
  };

  const shown = Math.round(turn) % 360;
  return (
    <section className="turntable" aria-labelledby="turntable-title">
      <div className="turntable-words">
        <h2 id="turntable-title">All the way around, by hand</h2>
        <p>Drag the plate sideways or use the arrow keys. In the studio the same turn becomes a film, or a single page that lets anyone turn the product.</p>
        <StudioLink set={() => set} task="film" className="btn btn-main">
          Film this turn in the studio
        </StudioLink>
        <output className="turntable-count" aria-hidden="true" data-user-content="">
          {shown}°
        </output>
      </div>
      <div className="turntable-plate" dir="ltr">
        <StageView scene={scene} touched={touched} label={t("A book and a mug on a turntable")}>
          <div className="still still-turntable" aria-hidden="true" />
        </StageView>
        <Degrees turn={turn} camera={set.camera} />
        <div
          role="slider"
          tabIndex={0}
          className="plate-grip"
          aria-label={t("Turntable")}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={shown}
          aria-valuetext={`${shown}°`}
          onPointerDown={(event) => {
            cancelAnimationFrame(coasting.current);
            const from = turn;
            let last = { at: performance.now(), dx: 0, speed: 0 };
            drag(event, {
              onMove: (dx) => {
                const at = performance.now();
                const speed = ((dx - last.dx) * 0.5) / Math.max(1, at - last.at);
                last = { at, dx, speed: last.speed * 0.6 + speed * 0.4 };
                move(from + dx * 0.5);
              },
              onEnd: (moved) => {
                if (moved && performance.now() - last.at < 60) coast(from + last.dx * 0.5, last.speed);
              },
            });
          }}
          onKeyDown={(event) => {
            const step = arrow(event, 5, 15);
            if (!step) return;
            event.preventDefault();
            cancelAnimationFrame(coasting.current);
            move(turn + step.x + step.y);
          }}
        />
      </div>
    </section>
  );
}

/** The scale on the plate, drawn where the camera sees it. */
function Degrees({ turn, camera }: { turn: number; camera: StageSet["camera"] }) {
  const [width, height] = [1000 * aspect, 1000];
  const marks = useMemo(() => {
    const eye = view(camera, bounds, aspect);
    return Array.from({ length: 72 }, (_, step) => {
      const degrees = step * 5;
      const angle = ((degrees + turn) * Math.PI) / 180;
      const front = Math.cos(angle);
      if (front < -0.1) return null;
      const long = degrees % 45 === 0 ? 1.075 : degrees % 15 === 0 ? 1.04 : 1;
      const [a, b] = [inside, outside * long].map((reach) => project(eye, [Math.sin(angle) * reach, 0, front * reach]));
      const far = project(eye, [Math.sin(angle) * outside * 1.19, 0, front * outside * 1.19]);
      return { degrees, path: `M${(a.x * width).toFixed(1)} ${(a.y * height).toFixed(1)}L${(b.x * width).toFixed(1)} ${(b.y * height).toFixed(1)}`, x: far.x * width, y: far.y * height, strong: degrees % 45 === 0, shown: Math.min(1, (front + 0.1) * 3) };
    });
  }, [turn, camera, width]);
  return (
    <svg className="degrees" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {marks.map((mark) =>
        mark ? (
          <g key={mark.degrees} opacity={mark.shown}>
            <path d={mark.path} strokeWidth={mark.strong ? 5 : 2.5} />
            {mark.strong ? (
              <text x={mark.x} y={mark.y + 10} textAnchor="middle">
                {(360 - mark.degrees) % 360}
              </text>
            ) : null}
          </g>
        ) : null,
      )}
    </svg>
  );
}
