"use client";
import { Download, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { fileName, readableSize, save, toast } from "@/kit";
import { setLook, useLook, useRoom } from "@/look";
import { arrow, drag } from "@/parts/drag";
import { LookPicker } from "@/parts/LookPicker";
import { Shutter } from "@/parts/Shutter";
import { StageView } from "@/parts/StageView";
import { StudioLink } from "@/parts/StudioLink";
import { useBox } from "@/parts/use-box";
import { type Place, project, view, within } from "@/stage/framing";
import { headAt } from "@/stage/light";
import { staged } from "@/stage/looks";
import { boundsOf } from "@/stage/measure";
import { lampNames } from "@/stage/names";
import { around, clamp, full, type Lamp, ranges, type StageSet } from "@/stage/set";
import type { Studio } from "@/stage/studio";
import { useLocale } from "@/use-locale";
import { trio } from "./sets";

/** The photo is a square inside the picture that fills the whole first screen. */
const side = 0.94;
type Moved = Record<number, Partial<Pick<Lamp, "angle" | "height">>>;
type Print = { address: string; blob: Blob; width: number; height: number };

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
  const [held, setHeld] = useState<number | null>(null);
  const [studio, setStudio] = useState<Studio | null>(null);
  const [share, setShare] = useState<number | null>(null);
  const [flash, setFlash] = useState(0);
  const [print, setPrint] = useState<Print | null>(null);

  const set = useMemo<StageSet>(() => {
    const lit = staged(trio, look, room, { turn: full(turn), tilt: 11, lens: 62, format: "1:1" });
    return { ...lit, lamps: lit.lamps.map((lamp, index) => ({ ...lamp, ...moved[index] })) };
  }, [look, room, turn, moved]);

  const place = useMemo<Place | null>(() => {
    if (!layout) return null;
    const { box, room: all } = layout;
    const size = Math.min(box.width, box.height * side);
    return { x: (box.left + (box.width - size) / 2) / all.width, y: (box.top + (box.height - size) / 2) / all.height, width: size / all.width, height: size / all.height };
  }, [layout]);
  const scene = useMemo(() => (place && ready ? { set, place, heads: true } : null), [set, place, ready]);

  // Another gel brings its own arrangement of lamps.
  const lastLook = useRef(look);
  useEffect(() => {
    if (lastLook.current === look) return;
    lastLook.current = look;
    setMoved({});
    setTouched(true);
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
  const greet = useCallback(() => {
    if (greeted.current || !studio) return;
    greeted.current = true;
    if (!studio.swift || calm()) return;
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
  }, [studio]);

  const shoot = async () => {
    if (share !== null) return;
    setShare(0);
    setFlash((count) => count + 1);
    try {
      const { studio: open } = await import("@/stage/studio");
      const { photo } = await import("@/stage/take");
      const { blob, width, height } = await photo(await open(), set, "png", 1600, { onProgress: setShare });
      setPrint((before) => {
        if (before) URL.revokeObjectURL(before.address);
        return { blob, width, height, address: URL.createObjectURL(blob) };
      });
    } catch (error) {
      toast.error(t("The picture could not be taken."), { description: error instanceof Error && error.name === "StageError" ? t(error.message) : t("Reload the page and try again.") });
    } finally {
      setShare(null);
    }
  };
  const dismiss = () => {
    if (print) URL.revokeObjectURL(print.address);
    setPrint(null);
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
        <StageView scene={scene} touched={touched} onStudio={setStudio} onFine={greet} className="hero-picture" label={t("A box, a bottle and a can on a sweep of coloured paper, lit by two lamps")} />
        {place && layout ? (
          <Grips
            set={set}
            place={place}
            room={layout.room}
            held={held}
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
      <p className="hero-hint">Drag a lamp, or turn the products.</p>
      <div className="hero-desk">
        <LookPicker name="hero-look" value={look} onChange={setLook} className="hero-gels" />
        <Shutter share={share} onPress={() => void shoot()} />
      </div>
      {flash ? <div key={flash} className="flash" aria-hidden="true" /> : null}
      <div className="hero-print" aria-live="polite">
        {print ? (
          <figure className="print">
            <button type="button" className="print-close" aria-label={t("Close")} onClick={dismiss}>
              <X size={18} aria-hidden="true" />
            </button>
            <img src={print.address} alt={t("The picture you have just taken")} width={print.width} height={print.height} />
            <figcaption>
              <span data-user-content="">
                {print.width} × {print.height} px, {readableSize(print.blob.size)}
              </span>
              <button type="button" className="btn btn-main" onClick={() => save(print.blob, fileName(`${t("Product")} ${look}`, "png"))}>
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
  onHold: (index: number | null) => void;
  onLamp: (index: number, next: Moved[number]) => void;
  onTurn: (turn: number) => void;
};

/** Handles over the lamps and the products. They lie on top of the picture, where the camera sees things. */
function Grips({ set, place, room, held, onHold, onLamp, onTurn }: GripsProps) {
  const bounds = boundsOf(set);
  const eye = within(view(set.camera, bounds), place);
  const spot = (point: readonly [number, number, number]) => {
    const { x, y, depth } = project(eye, point);
    return { x: x * room.width, y: y * room.height, scale: (eye.sx / depth) * (room.width / 2) };
  };
  const rings = set.lamps.map((lamp) => {
    const [x, y, z] = headAt(lamp, bounds);
    const reach = Math.hypot(x, z);
    const centre = spot([0, y, 0]);
    const across = spot([reach, y, 0]).x - centre.x;
    const deep = Math.max(spot([0, y, reach]).y - centre.y, across * 0.3);
    return { lamp, reach, y, at: spot([x, y, z]), centre, across, deep };
  });
  const middle = spot([0, bounds.height / 2, 0]);
  const half = bounds.radius * middle.scale;
  const tall = (bounds.height / 2) * middle.scale;
  const ring = held === null ? null : rings[held];
  const orbit = ring
    ? Array.from({ length: 49 }, (_, step) => {
        const angle = (step / 24) * Math.PI;
        const { x, y } = spot([Math.sin(angle) * ring.reach, ring.y, Math.cos(angle) * ring.reach]);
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
            onFocus={() => onHold(index)}
            onBlur={() => onHold(null)}
            onPointerDown={(event) => {
              const start = lamp.angle;
              const from = heading(at.x, at.y);
              onHold(index);
              drag(event, {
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
