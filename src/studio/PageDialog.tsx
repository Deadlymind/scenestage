"use client";
import { FileCode } from "lucide-react";
import { useState } from "react";
import { t } from "@/i18n";
import { fileName, save } from "@/kit";
import { useJob } from "@/parts/use-job";
import { pageFrames } from "@/stage/orders";
import type { StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { Dialog, Progress } from "./Dialog";
import { Choice } from "./fields";
import { TurnPreview } from "./TurnPreview";
import { titleOf } from "./title";

/** A single HTML file in which anybody can turn the products. */
export function PageDialog({ set, onClose }: { set: StageSet; onClose: () => void }) {
  useLocale();
  const [frames, setFrames] = useState(36);
  const [title, setTitle] = useState(() => titleOf(set));
  const job = useJob();
  const make = () =>
    job.run(async (watch) => {
      const [{ page }, { studio }] = await Promise.all([import("@/stage/take"), import("@/stage/studio")]);
      const name = title.trim() || titleOf(set);
      save(await page(await studio(), set, frames, name, watch), fileName(`${name} 360`, "html"));
      onClose();
    }, "The page could not be made.");
  return (
    <Dialog title="360° page" onClose={onClose} busy={job.share !== null} className="dialog-turn">
      <TurnPreview set={set} seconds={6} way={1} steps={frames} running={job.share === null} />
      <div className="dialog-form">
        <p>One HTML file that turns by dragging, with the arrow keys or by itself. It needs no connection and no other files.</p>
        <fieldset className="dialog-fields" disabled={job.share !== null}>
          <label className="text-field">
            <span>Title</span>
            <input type="text" maxLength={80} value={title} data-user-content="" onChange={(event) => setTitle(event.target.value)} />
          </label>
          <Choice label="Pictures for one turn" options={pageFrames.map((count) => ({ id: String(count), name: String(count) }))} value={String(frames)} onChange={(count) => setFrames(Number(count))} />
        </fieldset>
        <p className="fine">More pictures turn more smoothly and make a larger file.</p>
        {job.share === null ? (
          <button type="button" className="btn btn-main" onClick={() => void make()}>
            <FileCode size={18} aria-hidden="true" />
            Make the page
          </button>
        ) : (
          <Progress share={job.share} onCancel={job.cancel} text={t("Taking picture {current} of {total}", { current: Math.min(frames, Math.floor(job.share * frames) + 1), total: frames })} />
        )}
      </div>
    </Dialog>
  );
}
