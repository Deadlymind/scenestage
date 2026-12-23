"use client";
import { Film, RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { fileName, save } from "@/kit";
import { Range } from "@/parts/range";
import { useJob } from "@/parts/use-job";
import { type FilmOrder, filmPixels, filmRates, filmSeconds, filmSizes } from "@/stage/orders";
import type { StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { Dialog, Progress } from "./Dialog";
import { Choice } from "./fields";
import { TurnPreview } from "./TurnPreview";
import { titleOf } from "./title";

/** One turn of the products as a WebM film. */
export function FilmDialog({ set, onClose, onPage }: { set: StageSet; onClose: () => void; onPage: () => void }) {
  useLocale();
  const [order, setOrder] = useState<FilmOrder>({ seconds: 6, size: 720, rate: 30, way: 1 });
  const [able, setAble] = useState<boolean | null>(null);
  const job = useJob();
  useEffect(() => {
    void import("@/stage/take").then(({ canFilm }) => canFilm()).then(setAble, () => setAble(false));
  }, []);
  const { width, height } = filmPixels(set.camera.format, order.size);
  const pictures = Math.round(order.seconds * order.rate);
  const make = () =>
    job.run(async (watch) => {
      const [{ film }, { studio }] = await Promise.all([import("@/stage/take"), import("@/stage/studio")]);
      save(await film(await studio(), set, order, watch), fileName(`${titleOf(set)} ${width}x${height}`, "webm"));
      onClose();
    }, "The film could not be made.");

  return (
    <Dialog title="Film the turn" onClose={onClose} busy={job.share !== null} className="dialog-turn">
      <TurnPreview set={set} seconds={order.seconds} way={order.way} steps={0} running={job.share === null} />
      <div className="dialog-form">
        {able === false ? (
          <>
            <p>This browser cannot write WebM films. Use Chrome, Edge or Firefox, or save the 360° page.</p>
            <button type="button" className="btn btn-main" onClick={onPage}>
              360° page
            </button>
          </>
        ) : (
          <>
            <fieldset className="dialog-fields" disabled={job.share !== null}>
              <Range name="Length" unit="s" step={0.5} min={filmSeconds[0]} max={filmSeconds[1]} value={order.seconds} onChange={(seconds) => setOrder({ ...order, seconds })} />
              <Choice label="Shorter side" options={filmSizes.map((size) => ({ id: String(size), name: `${size} px` }))} value={String(order.size)} onChange={(size) => setOrder({ ...order, size: Number(size) })} />
              <Choice label="Pictures per second" options={filmRates.map((rate) => ({ id: String(rate), name: String(rate) }))} value={String(order.rate)} onChange={(rate) => setOrder({ ...order, rate: Number(rate) as FilmOrder["rate"] })} />
              <Choice
                label="Direction"
                options={[
                  { id: "1", name: "Anticlockwise", icon: <RotateCcw size={18} aria-hidden="true" /> },
                  { id: "-1", name: "Clockwise", icon: <RotateCw size={18} aria-hidden="true" /> },
                ]}
                value={String(order.way)}
                onChange={(way) => setOrder({ ...order, way: way === "1" ? 1 : -1 })}
              />
            </fieldset>
            <p className="fine">{t("One full turn in {count} pictures of {width} × {height} px. It repeats without a jump.", { count: pictures, width, height })}</p>
            {set.backdrop.kind === "none" ? <p className="fine">A film has no transparency. White takes its place.</p> : null}
            {job.share === null ? (
              <button type="button" className="btn btn-main" disabled={able === null} onClick={() => void make()}>
                <Film size={18} aria-hidden="true" />
                Make the film
              </button>
            ) : (
              <Progress share={job.share} onCancel={job.cancel} text={t("Taking picture {current} of {total}", { current: Math.min(pictures, Math.floor(job.share * pictures) + 1), total: pictures })} />
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
