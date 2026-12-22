"use client";
import { ImagePlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import { toast, useIntake } from "@/kit";
import { useLook, useRoom } from "@/look";
import { StageView } from "@/parts/StageView";
import { StudioLink } from "@/parts/StudioLink";
import { files, pictureTypes } from "@/stage/files";
import { project, view } from "@/stage/framing";
import { staged, wider } from "@/stage/looks";
import { boundsOf, sizeOf } from "@/stage/measure";
import { kindNames } from "@/stage/names";
import { type Product, product, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { lineup } from "./sets";

const aspect = 3;
const camera = { tilt: 9, lens: 90, zoom: 97, y: 7 } as const;
type Wrapped = { id: string; sizes: Record<string, number> };

/** The six shapes in a row, in their true sizes to each other. */
export function Shapes() {
  useLocale();
  const look = useLook();
  const { room, ready } = useRoom();
  const [wrapped, setWrapped] = useState<Wrapped | null>(null);
  const [busy, setBusy] = useState(false);

  const products = useMemo<readonly Product[]>(
    () => (wrapped ? lineup.map((each) => ({ ...each, label: { ...each.label, art: "picture" as const, picture: wrapped.id, size: wrapped.sizes[each.kind] ?? 100 } })) : lineup),
    [wrapped],
  );
  const set = useMemo<StageSet>(() => wider(staged(products, look, room, camera), 1.5), [products, look, room]);
  const scene = useMemo(() => (ready ? { set, aspect } : null), [set, ready]);
  const places = useMemo(() => {
    const bounds = boundsOf({ products: lineup });
    const eye = view(set.camera, bounds, aspect);
    return lineup.map((each) => {
      const size = sizeOf(each);
      const left = project(eye, [(each.x - size.width / 2) / 100, 0, 0]).x;
      const right = project(eye, [(each.x + size.width / 2) / 100, 0, 0]).x;
      return { left: (left + right) / 2, width: right - left };
    });
  }, [set.camera]);

  const wrap = async (file: File) => {
    setBusy(true);
    try {
      const id = await files.add(file);
      const [{ solids }, { firstSize }] = await Promise.all([import("@/stage/shapes/products"), import("@/stage/label")]);
      const picture = files.picture(id);
      if (!picture) return;
      const sizes = Object.fromEntries(
        lineup.map((each) => {
          const sheet = solids[each.kind]?.(each.dims).sheet;
          return [each.kind, sheet ? firstSize(sheet, picture) : 100];
        }),
      );
      setWrapped({ id, sizes });
      document.getElementById("shapes")?.scrollIntoView({ block: "nearest" });
    } catch (error) {
      toast.error(t("This picture could not be opened."), { description: error instanceof Error && error.name === "StageError" ? t(error.message) : t("Save it as PNG or JPEG and try again.") });
    } finally {
      setBusy(false);
    }
  };
  const intake = useIntake({ accept: pictureTypes, dropText: t("Drop the picture to wrap it around all six"), onFiles: ([file]) => void wrap(file) });

  return (
    <section id="shapes" className="shapes" aria-labelledby="shapes-title">
      <header className="section-head">
        <h2 id="shapes-title">No 3D model? Build the product here.</h2>
        <div>
          <p>Six shapes, made from a few measurements in millimetres and shown in their true sizes to each other. Put your label on them, or open a GLB file instead.</p>
          <div className="row">
            {intake.field}
            <button type="button" className="btn" onClick={intake.pick} disabled={busy}>
              <ImagePlus size={18} aria-hidden="true" />
              Put your picture on all six
            </button>
            {wrapped ? (
              <button type="button" className="btn btn-quiet" onClick={() => setWrapped(null)}>
                <X size={18} aria-hidden="true" />
                Remove the picture
              </button>
            ) : null}
          </div>
        </div>
      </header>
      <div className="row-scroll">
        <div className="row-stage" dir="ltr">
          <StageView scene={scene} touched={wrapped !== null} goal={40} label={t("A book, a bottle, a box, a phone, a can and a mug next to each other")}>
            <div className="still still-shapes" aria-hidden="true" />
          </StageView>
          <ul className="row-names">
            {products.map((each, index) => {
              const size = sizeOf(each);
              return (
                <li key={each.kind} style={{ left: `${places[index].left * 100}%`, width: `max(${places[index].width * 100}%, 5.2rem)` }}>
                  <StudioLink set={() => staged([product(each.kind, { label: each.label })], look, room, { tilt: 12, turn: each.kind === "bottle" || each.kind === "can" ? 0 : 24, format: "4:5" })}>
                    <strong>{kindNames[each.kind]}</strong>
                    <span data-user-content="">{`${Math.round(each.dims.height)} × ${Math.round(size.width)} mm`}</span>
                  </StudioLink>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
