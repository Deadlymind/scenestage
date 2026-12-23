"use client";
// The set with the frame of the photo laid over it. Drag to turn and tilt,
// scroll or pinch to come closer, two fingers or Shift to move the picture.
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useMemo, useRef } from "react";
import { t } from "@/i18n";
import { arrow } from "@/parts/drag";
import { type Mood, StageView } from "@/parts/StageView";
import { useBox } from "@/parts/use-box";
import { fitted, view, within } from "@/stage/framing";
import { boundsOf } from "@/stage/measure";
import { areaOf, productAt } from "@/stage/pick";
import { type Camera, clamp, formats, full, ranges, type StageSet } from "@/stage/set";
import type { Studio } from "@/stage/studio";
import { useLocale } from "@/use-locale";

const { tilt, zoom, x: across, y: upward } = ranges.camera;
type Finger = { x: number; y: number };
type Props = {
  set: StageSet;
  ready: boolean;
  /** Draw the lamps too, because one of them is being moved. */
  heads: boolean;
  picked: string | null;
  onPick: (id: string | null) => void;
  onCamera: (next: Partial<Camera>, label: string) => void;
  onStart: () => void;
  onStudio: (studio: Studio) => void;
  onMood: (mood: Mood, trouble: string) => void;
  /** Why there is no live picture, if there is none. */
  why: string;
  /** Room to keep free around the photo, in pixels. */
  margin: { x: number; y: number };
  /** A finished picture that stands in until the live one is there: of just this set, or of the one it began as. Whatever it does not show is drawn at once. */
  poster: "same" | "like" | null;
  touched: boolean;
  children?: ReactNode;
};

export function Viewfinder({ set, ready, heads, picked, onPick, onCamera, onStart, onStudio, onMood, why, margin, poster, touched, children }: Props) {
  useLocale();
  const area = useRef<HTMLDivElement>(null);
  const layout = useBox(area, area);
  const place = useMemo(() => {
    if (!layout) return null;
    const { width, height } = layout.room;
    const inner = { width: Math.max(80, width - margin.x * 2), height: Math.max(80, height - margin.y * 2) };
    const fit = fitted(inner.width, inner.height, formats[set.camera.format]);
    const [w, h] = [(fit.width * inner.width) / width, (fit.height * inner.height) / height];
    return { x: (1 - w) / 2, y: (1 - h) / 2, width: w, height: h };
  }, [layout, margin, set.camera.format]);
  const scene = useMemo(() => (place && ready ? { set, place, heads } : null), [set, place, heads, ready]);

  // What the hands need to know, without starting anew on every change.
  const now = useRef({ camera: set.camera, size: 1 });
  useEffect(() => {
    now.current = { camera: set.camera, size: layout && place ? layout.room.width * place.width : 1 };
  });

  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      // Ctrl and the wheel is what a pinch on a touchpad sends. Both come closer.
      event.preventDefault();
      const by = Math.exp(-clamp(event.deltaY * (event.deltaMode === 1 ? 18 : 1), -240, 240) * (event.ctrlKey ? 0.008 : 0.0016));
      onCamera({ zoom: clamp(now.current.camera.zoom * by, ...zoom) }, "camera-zoom");
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [onCamera]);

  const fingers = useRef(new Map<number, Finger>());
  const from = useRef<{ camera: Camera; at: Finger; apart: number; moved: boolean; count: number } | null>(null);
  const middle = () => {
    const all = [...fingers.current.values()];
    const at = { x: all.reduce((sum, one) => sum + one.x, 0) / all.length, y: all.reduce((sum, one) => sum + one.y, 0) / all.length };
    return { at, apart: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0, count: all.length };
  };
  const begin = (moved: boolean) => {
    from.current = fingers.current.size ? { camera: now.current.camera, moved, ...middle() } : null;
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button > 1) return;
    if (event.button === 1) event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    onStart();
    begin(fingers.current.size > 1);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.has(event.pointerId) || !from.current) return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const start = from.current;
    const { at, apart, count } = middle();
    const [dx, dy] = [at.x - start.at.x, at.y - start.at.y];
    if (!start.moved && Math.hypot(dx, dy) < 4) return;
    start.moved = true;
    const { size } = now.current;
    if (count > 1 || event.shiftKey || event.buttons === 4) {
      onCamera(
        {
          x: clamp(start.camera.x + (dx / size) * 100, ...across),
          y: clamp(start.camera.y - (dy / size) * 100, ...upward),
          ...(start.apart > 20 && apart ? { zoom: clamp((start.camera.zoom * apart) / start.apart, ...zoom) } : {}),
        },
        "camera-move",
      );
    } else onCamera({ turn: full(start.camera.turn + dx * 0.45), tilt: clamp(start.camera.tilt + dy * 0.3, ...tilt) }, "camera-turn");
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.delete(event.pointerId)) return;
    const start = from.current;
    if (event.type === "pointerup" && start && !start.moved && layout && place) {
      const box = event.currentTarget.getBoundingClientRect();
      const eye = within(view(set.camera, boundsOf(set)), place);
      onPick(productAt(set, eye, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height)?.id ?? null);
    }
    begin(true);
  };
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const { camera } = now.current;
    const step = arrow(event, 3, 15);
    if (step) {
      event.preventDefault();
      onStart();
      onCamera(step.x ? { turn: full(camera.turn + step.x) } : { tilt: clamp(camera.tilt + step.y, ...tilt) }, "camera-turn");
    } else if (event.key === "Home") {
      event.preventDefault();
      onCamera({ zoom: 100, x: 0, y: 0 }, "camera-fit");
    } else if (event.key === "+" || event.key === "=" || event.key === "-") {
      event.preventDefault();
      onCamera({ zoom: clamp(camera.zoom * (event.key === "-" ? 1 / 1.08 : 1.08), ...zoom) }, "camera-zoom");
    }
  };

  const mark = useMemo(() => {
    const product = set.products.find((one) => one.id === picked);
    if (!product || !place) return null;
    const { left, top, right, bottom } = areaOf(product, set, within(view(set.camera, boundsOf(set)), place));
    return { left: `${left * 100}%`, top: `${top * 100}%`, width: `${(right - left) * 100}%`, height: `${(bottom - top) * 100}%` };
  }, [set, picked, place]);
  const frame = place && { left: `${place.x * 100}%`, top: `${place.y * 100}%`, width: `${place.width * 100}%`, height: `${place.height * 100}%` };

  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the picture is turned with the arrow keys
    <div ref={area} className="viewfinder" dir="ltr" data-behind={set.backdrop.kind} role="application" tabIndex={0} aria-label={t("The set. Turn it with the arrow keys, come closer with plus and minus.")} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={press}>
      {frame ? <div className="checks" style={frame} /> : null}
      {poster ? <div className="poster" aria-hidden="true" /> : null}
      <StageView scene={scene} touched={touched} wanted={ready && poster !== "same"} alert goal={36} onStudio={onStudio} onMood={onMood} className="viewfinder-stage" label={t("Preview of the photo")} />
      {frame ? (
        <div className="frame" style={frame} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
      ) : null}
      {mark ? <div className="mark" style={mark} aria-hidden="true" /> : null}
      <p className="why" role="status">
        {why}
      </p>
      {children}
    </div>
  );
}
