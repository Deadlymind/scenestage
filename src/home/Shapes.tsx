"use client";
import { FolderOpen, ImagePlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import { useIntake } from "@/kit";
import { useLook, useRoom } from "@/look";
import { complain } from "@/parts/complain";
import { StageView } from "@/parts/StageView";
import { StudioLink, useStudio } from "@/parts/StudioLink";
import { usePicker } from "@/parts/use-picker";
import { files, modelTypes, pictureTypes } from "@/stage/files";
import { project, view } from "@/stage/framing";
import { staged, wider } from "@/stage/looks";
import { boundsOf, sizeOf } from "@/stage/measure";
import { kindNames } from "@/stage/names";
import { type Product, product, type StageSet } from "@/stage/set";
import { sheetOf } from "@/stage/sheet";
import { useLocale } from "@/use-locale";
import { lineup } from "./sets";

const aspect = 3;
const camera = { tilt: 9, lens: 90, zoom: 160, y: 6 } as const;
type Wrapped = { id: string; sizes: Record<string, number> };

/** The six shapes in a row, in their true sizes to each other. */
export function Shapes() {
  useLocale();
  const look = useLook();
  const { room, ready } = useRoom();
  const [wrapped, setWrapped] = useState<Wrapped | null>(null);
  const [busy, setBusy] = useState(false);
  const openStudio = useStudio();

  const products = useMemo<readonly Product[]>(
    () => (wrapped ? lineup.map((each) => ({ ...each, label: { ...each.label, art: "picture" as const, picture: wrapped.id, size: wrapped.sizes[each.kind] ?? 100 } })) : lineup),
    [wrapped],
  );
  const set = useMemo<StageSet>(() => wider(staged(products, look, room, camera), 1.5), [products, look, room]);
  const scene = useMemo(() => (ready ? { set, aspect } : null), [set, ready]);
  // The names stand where the camera sees the feet of the products.
  const places = useMemo(() => {
    const eye = view(set.camera, boundsOf({ products: lineup }), aspect);
    return lineup.map(({ x }) => project(eye, [x / 100, 0, 0]).x);
  }, [set.camera]);
  const column = places[1] - places[0];

  const wrap = async (file: File) => {
    setBusy(true);
    try {
      const id = await files.add(file);
      const { firstSize } = await import("@/stage/label");
      const picture = files.picture(id);
      if (!picture) return;
      const sizes = Object.fromEntries(
        lineup.map((each) => {
          const sheet = sheetOf(each.kind, each.dims);
          return [each.kind, sheet ? firstSize(sheet, picture) : 100];
        }),
      );
      setWrapped({ id, sizes });
      document.getElementById("shapes")?.scrollIntoView({ block: "nearest" });
    } catch (error) {
      complain("This picture could not be opened.", error, "Save it as PNG or JPEG and try again.");
    } finally {
      setBusy(false);
    }
  };
  const openModel = async (file: File) => {
    setBusy(true);
    try {
      const id = await files.add(file);
      const model = files.model(id);
      if (model) await openStudio(staged([product("model", { file: id, name: file.name.replace(/\.glb$/i, ""), shape: model.shape })], look, room, { tilt: 12, turn: 24, format: "4:5" }));
    } catch (error) {
      complain("This model could not be opened.", error, "Could not read this model. Check that it is an uncompressed GLB with embedded textures.");
    } finally {
      setBusy(false);
    }
  };
  const pictures = usePicker(pictureTypes, (file) => void wrap(file));
  const models = usePicker(modelTypes, (file) => void openModel(file));
  const intake = useIntake({
    accept: `${pictureTypes},${modelTypes}`,
    dropText: t("Drop a picture to wrap it around all six, or a 3D model to open it in the studio"),
    onFiles: ([file]) => void (/\.glb$/i.test(file.name) ? openModel(file) : wrap(file)),
  });

  return (
    <section id="shapes" className="shapes" aria-labelledby="shapes-title">
      <header className="section-head">
        <h2 id="shapes-title">No 3D model? Build the product here.</h2>
        <div>
          <p>Six shapes, made from a few measurements in millimetres and shown in their true sizes to each other. Put your label on them, or open a GLB file instead.</p>
          <div className="row">
            {intake.field}
            {pictures.field}
            {models.field}
            <button type="button" className="btn" onClick={pictures.pick} disabled={busy}>
              <ImagePlus size={18} aria-hidden="true" />
              Put your picture on all six
            </button>
            <button type="button" className="btn" onClick={models.pick} disabled={busy}>
              <FolderOpen size={18} aria-hidden="true" />
              Open GLB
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
          <StageView scene={scene} touched={wrapped !== null} label={t("A book, a bottle, a box, a phone, a can and a mug next to each other")}>
            <div className="still still-shapes" aria-hidden="true" />
          </StageView>
          <ul className="row-names">
            {products.map((each, index) => {
              const size = sizeOf(each);
              return (
                <li key={each.kind} style={{ left: `${places[index] * 100}%`, width: `${column * 100}%` }}>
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
