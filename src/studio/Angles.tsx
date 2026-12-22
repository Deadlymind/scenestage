"use client";
// Kept angles, as a strip of small prints.
import { Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { t } from "@/i18n";
import { StageView } from "@/parts/StageView";
import { type Angle, formats, limits, seenFrom, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { isAt } from "./changes";
import { angleNameOf } from "./names";

/** A value once it has stopped changing. The small prints wait until the hands are off the large one. */
function useSettled<T>(value: T, wait: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

type Props = { set: StageSet; ready: boolean; onGo: (angle: Angle) => void; onKeep: () => void; onRemove: (angle: Angle) => void };

export function Angles({ set, ready, onGo, onKeep, onRemove }: Props) {
  useLocale();
  const { angles } = set;
  // Only what the prints show. Moving the camera does not change them.
  const { products, lamps, fill, backdrop, floor, camera } = set;
  const { kelvin, exposure } = camera;
  const kept = useMemo(() => ({ products, lamps, fill, backdrop, floor, kelvin, exposure }), [products, lamps, fill, backdrop, floor, kelvin, exposure]);
  const settled = useSettled(kept, 900);
  const full = angles.length >= limits.angles;
  return (
    <div className="angles">
      <ul aria-label={t("Kept angles")}>
        {angles.map((angle, at) => (
          <li key={angle.id}>
            <button type="button" className="angle" title={angleNameOf(angle, at)} aria-label={angleNameOf(angle, at)} data-user-content="" aria-pressed={isAt(camera, angle)} onClick={() => onGo(angle)} style={{ aspectRatio: formats[angle.camera.format] }}>
              <Print set={set} settled={settled} angle={angle} ready={ready} />
            </button>
            <button type="button" className="angle-remove" aria-label={t("Remove {name}", { name: angleNameOf(angle, at) })} onClick={() => onRemove(angle)}>
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="angle-keep" onClick={onKeep} disabled={full} title={full ? t("There is room for {count} angles. Remove one first.", { count: limits.angles }) : undefined}>
        <Plus size={18} aria-hidden="true" />
        <span>Keep this angle</span>
      </button>
    </div>
  );
}

type Kept = Pick<StageSet, "products" | "lamps" | "fill" | "backdrop" | "floor"> & { kelvin: number; exposure: number };
function Print({ set, settled, angle, ready }: { set: StageSet; settled: Kept; angle: Angle; ready: boolean }) {
  const { look, room } = set;
  const scene = useMemo(() => {
    if (!ready) return null;
    const { kelvin, exposure, ...rest } = settled;
    return { set: seenFrom({ look, room, angles: [], ...rest, camera: { ...angle.camera, kelvin, exposure } }, angle.camera) };
  }, [settled, angle.camera, look, room, ready]);
  return <StageView scene={scene} touched goal={16} label="" />;
}
