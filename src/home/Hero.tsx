"use client";
import { Download, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { fileName, readableSize, save } from "@/kit";
import { setLook, useLook, useRoom } from "@/look";
import { arrow, drag } from "@/parts/drag";
import { LookPicker } from "@/parts/LookPicker";
import { Shutter } from "@/parts/Shutter";
import { type Mood, StageView } from "@/parts/StageView";
import { StudioLink } from "@/parts/StudioLink";
import { useBox } from "@/parts/use-box";
import { useJob } from "@/parts/use-job";
import { type Place, project, view, within } from "@/stage/framing";
import { headAt } from "@/stage/light";
import { staged } from "@/stage/looks";
import { boundsOf } from "@/stage/measure";
import { lampNames } from "@/stage/names";
import { around, clamp, full, type Lamp, ranges, type StageSet } from "@/stage/set";
import type { Studio } from "@/stage/studio";
import { useLocale } from "@/use-locale";
import { trio } from "./sets";

/** The photo is a square in the picture that fills the whole first screen: as large as its frame, see home.css. */
const side = { width: 1.08, height: 0.94 };
type Moved = Record<number, Partial<Pick<Lamp, "angle" | "height">>>;
type Print = { address: string; blob: Blob; width: number; height: number; name: string };

/** What can be done with the set right now. */
const hints: Record<Exclude<Mood, "failed">, string> = {
  warming: "The lamps are warming up.",
  asleep: "Take hold of a lamp, and the studio switches on.",
  live: "Drag a lamp, or turn the products.",
};
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Hero({ turn, onTurn }: { turn: number; onTurn: (turn: number) => void }) {
  useLocale();
  const look = useLook();
  const { room, ready } = useRoom();
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const layout = useBox(frame, stage);
  const [moved, setMoved] = useState<Moved>({});
  const [touched, setTouched] = useState(false);
  /** A hand is close to the lamps. */
  const [near, setNear] = useState(false);
  const [{ mood, trouble }, setState] = useState<{ mood: Mood; trouble: string }>({ mood: "warming", trouble: "" });
  const onMood = useCallback((mood: Mood, trouble: string) => setState({ mood, trouble }), []);
  const hint = mood === "failed" ? trouble : hints[mood];
  const [held, setHeld] = useState<number | null>(null);
  const [studio, setStudio] = useState<Studio | null>(null);
  const shot = useJob();
  const [flash, setFlash] = useState(0);
  const [print, setPrint] = useState<Print | null>(null);
  useEffect(() => {
    if (!print) return;
    return () => URL.revokeObjectURL(print.address);
  }, [print]);

  const set = useMemo<StageSet>(() => {
    const lit = staged(trio, look, room, { turn: full(turn), tilt: 11, lens: 62, format: "1:1" });
    return { ...lit, lamps: lit.lamps.map((lamp, index) => ({ ...lamp, ...moved[index] })) };
  }, [look, room, turn, moved]);

  const place = useMemo<Place | null>(() => {
    if (!layout) return null;
    const { box, room: all } = layout;
    const size = Math.min(box.width * side.width, box.height * side.height);
    return { x: (box.left + (box.width - size) / 2) / all.width, y: (box.top + (box.height - size) / 2) / all.height, width: size / all.width, height: size / all.height };
  }, [layout]);
  const scene = useMemo(() => (place && ready ? { set, place, heads: true } : null), [set, place, ready]);

  // Another gel brings its own arrangement of lamps.
  const lastLook = useRef(look);
  useEffect(() => {
    if (lastLook.current === look) return;
    lastLook.current = look;
    setMoved({});
  }, [look]);

  const change = useCallback((index: number, next: Moved[number]) => {
    setTouched(true);
    setMoved((before) => ({ ...before, [index]: { ...before[index], ...next } }));
  }, []);

  // When everything is there, the coloured lamp moves a little: these things can be taken by the hand.
  const greeted = useRef(false);
  const stop = useRef(false);
  const lamps = useRef(set.lamps);
  useEffect(() => {
    lamps.current = set.lamps;
  }, [set]);
  useEffect(() => {
    if (mood !== "live" || greeted.current || !studio) return;
    greeted.current = true;
    if (stop.current || !studio.swift || calm()) return;
    const from = lamps.current[1]?.angle ?? 0;
    const since = performance.now();
    const step = () => {
      const time = clamp((performance.now() - since) / 1100, 0, 1);
      const eased = time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2;
      if (stop.current) return;
      setMoved((before) => ({ ...before, 1: { ...before[1], angle: around(from - 26 * eased) } }));
      if (time < 1) requestAnimationFrame(step);
    };
    setTouched(true);
    requestAnimationFrame(step);
  }, [mood, studio]);

  const shoot = () => {
    setFlash((count) => count + 1);
    void shot.run(async (watch) => {
      const [{ studio: open }, { photo }] = await Promise.all([import("@/stage/studio"), import("@/stage/take")]);
      const opened = await open();
      // A slow device takes a smaller one, rather than keeping everybody waiting.
      const long = opened.exposures(1600, 1600) < 20 ? 1200 : 1600;
      const { blob, width, height } = await photo(opened, set, "png", long, watch);
      watch.signal.throwIfAborted();
      // Named after the light it was taken in. The room may have another one by the time it is saved.
      setPrint({ blob, width, height, address: URL.createObjectURL(blob), name: fileName(`${t("Product")} ${look} ${width}x${height}`, "png") });
    }, "The picture could not be taken.");
  };

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-words">
        <h1 id="hero-title">Light it, turn it, take the picture.</h1>
        <div className="hero-more">
          <p>A photo studio for products that are still an idea. Build a bottle, a box or a mug, put your label on it and light it like a photographer.</p>
          <StudioLink set={() => set} className="btn btn-main">
            Open this set in the studio
          </StudioLink>
        </div>
      </div>
      <div ref={frame} className="hero-frame">
        <div className="still-hero" aria-hidden="true" />
      </div>
      <div ref={stage} className="hero-stage" dir="ltr">
        <StageView scene={scene} touched={touched} wanted={near} onStudio={setStudio} onMood={onMood} className="hero-picture" label={t("A box, a bottle and a can on a sweep of coloured paper, lit by two lamps")} />
        {place && layout && mood !== "failed" ? (
          <Grips
            set={set}
            place={place}
            room={layout.room}
            held={held}
            onNear={() => setNear(true)}
            onHold={(index) => {
              stop.current = true;
              setHeld(index);
            }}
            onLamp={change}
            onTurn={(next) => {
              setTouched(true);
              stop.current = true;
              onTurn(next);
            }}
          />
        ) : null}
      </div>
      <p className="hero-hint" role="status">
        {hint}
      </p>
      <div className="hero-desk">
        <LookPicker name="hero-look" value={look} onChange={setLook} className="hanging hero-gels" />
        <Shutter share={shot.share} waiting={mood === "warming" || mood === "failed" ? t(hint) : undefined} onPress={shoot} onCancel={shot.cancel} />
      </div>
      {flash ? <div key={flash} className="flash" aria-hidden="true" /> : null}
      <div className="hero-print" aria-live="polite">
        {print ? (
          <figure className="print">
            <button type="button" className="print-close" aria-label={t("Close")} onClick={() => setPrint(null)}>
              <X size={18} aria-hidden="true" />
            </button>
            <img src={print.address} alt={t("The picture you have just taken")} width={print.width} height={print.height} />
            <figcaption>
              <bdi dir="ltr" data-user-content="">
                {print.width} × {print.height} px, {readableSize(print.blob.size)}
              </bdi>
              <button type="button" className="btn btn-main" onClick={() => save(print.blob, print.name)}>
                <Download size={18} aria-hidden="true" />
                Download PNG
              </button>
            </figcaption>
          </figure>
        ) : null}
      </div>
    </section>
  );
}

type GripsProps = {
  set: StageSet;
  place: Place;
  room: { width: number; height: number };
  held: number | null;
  onNear: () => void;
  onHold: (index: number | null) => void;
  onLamp: (index: number, next: Moved[number]) => void;
  onTurn: (turn: number) => void;
};

/** Handles over the lamps and the products. They lie on top of the picture, where the camera sees things. */
function Grips({ set, place, room, held, onNear, onHold, onLamp, onTurn }: GripsProps) {
  const bounds = boundsOf(set);
  const eye = within(view(set.camera, bounds), place);
  const spot = (point: readonly [number, number, number]) => {
    const { x, y, depth } = project(eye, point);
    return { x: x * room.width, y: y * room.height, scale: (eye.sx / depth) * (room.width / 2) };
  };
  const rings = set.lamps.map((lamp) => {
    const at = headAt(lamp, bounds);
    const y = at[1];
    // All places at this height that the lamp can be moved to.
    const rail = (angle: number) => {
      const [x, , z] = headAt({ ...lamp, angle }, bounds);
      return spot([x, y, z]);
    };
    const centre = spot([0, y, 0]);
    const across = rail(90).x - centre.x;
    const deep = Math.max(rail(0).y - centre.y, across * 0.3);
    return { lamp, rail, at: spot(at), centre, across, deep };
  });
  const middle = spot([0, bounds.height / 2, 0]);
  const half = bounds.radius * middle.scale;
  const tall = (bounds.height / 2) * middle.scale;
  const ring = held === null ? null : rings[held];
  const orbit = ring
    ? Array.from({ length: 49 }, (_, step) => {
        const { x, y } = ring.rail(step * 7.5);
        return `${step ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(" ")
    : "";

  return (
    <>
      {ring ? (
        <svg className="orbit" width={room.width} height={room.height} aria-hidden="true">
          <path d={orbit} />
        </svg>
      ) : null}
      <div
        role="slider"
        tabIndex={0}
        className="grip-table"
        aria-label={t("Turn the products")}
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={Math.round(full(set.camera.turn)) % 360}
        aria-valuetext={`${Math.round(full(set.camera.turn)) % 360}°`}
        style={{ left: middle.x - half, top: middle.y - tall, width: half * 2, height: tall * 2 }}
        onPointerEnter={onNear}
        onFocus={onNear}
        onPointerDown={(event) => {
          const from = set.camera.turn;
          drag(event, { onMove: (dx) => onTurn(full(from + dx * 0.5)) });
        }}
        onKeyDown={(event) => {
          const step = arrow(event, 3, 15);
          if (!step) return;
          event.preventDefault();
          onTurn(full(set.camera.turn + step.x + step.y));
        }}
      />
      {rings.map(({ lamp, at, centre, across, deep }, index) => {
        const size = Math.max(64, at.scale * 1.06);
        const heading = (x: number, y: number) => (Math.atan2((x - centre.x) / across, (y - centre.y) / deep) * 180) / Math.PI;
        return (
          <div
            key={lamp.id}
            role="slider"
            tabIndex={0}
            className="grip-lamp"
            data-held={held === index || undefined}
            aria-label={t(lampNames[lamp.shape])}
            aria-valuemin={-180}
            aria-valuemax={180}
            aria-valuenow={Math.round(lamp.angle)}
            aria-valuetext={t("{angle}° around the products, {height}° high", { angle: Math.round(full(lamp.angle)), height: Math.round(lamp.height) })}
            style={{ left: at.x - size / 2, top: at.y - size / 2, width: size, height: size, "--gel-light": lamp.colour } as CSSProperties}
            onPointerEnter={onNear}
            onFocus={() => {
              onNear();
              onHold(index);
            }}
            onBlur={() => onHold(null)}
            onPointerDown={(event) => {
              const start = lamp.angle;
              const from = heading(at.x, at.y);
              drag(event, {
                onStart: () => onHold(index),
                onMove: (dx, dy) => onLamp(index, { angle: around(start + around(heading(at.x + dx, at.y + dy) - from)) }),
                onEnd: () => onHold(null),
              });
            }}
            onKeyDown={(event) => {
              const step = arrow(event, 3, 15);
              if (!step) return;
              event.preventDefault();
              onLamp(index, step.x ? { angle: around(lamp.angle + step.x) } : { height: clamp(lamp.height + step.y, ranges.lamp.height[0], ranges.lamp.height[1]) });
            }}
          />
        );
      })}
    </>
  );
}
