"use client";
// What the shutter makes, and the ways to more than one picture.
import { Copy, FileCode, Film, ListChecks } from "lucide-react";
import { useState } from "react";
import { t } from "@/i18n";
import { SendMenu } from "@/kit";
import { NumberField } from "@/parts/range";
import { pixels } from "@/stage/framing";
import { longRange, longSides, type PictureKind, pictureKinds, pictureNames } from "@/stage/orders";
import type { StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { setOutput, useOutput } from "./output";
import "./output.css";

type Props = {
  set: StageSet;
  /** The longest side a picture can have on this device, if it is known yet. */
  largest: number | null;
  busy: boolean;
  onFilm: () => void;
  onPage: () => void;
  onList: () => void;
  onCopy: () => void;
  /** Makes the file that another app will get. */
  make: () => Promise<File[]>;
};

export function OutputBar({ set, largest, busy, onFilm, onPage, onList, onCopy, make }: Props) {
  useLocale();
  const { kind, long } = useOutput();
  const [own, setOwn] = useState(false);
  const preset = !own && (longSides as readonly number[]).includes(long);
  const { width, height } = pixels(set.camera.format, Math.min(long, largest ?? long));
  return (
    <>
      <div className="output-picture">
        <label className="select-field">
          <span>File type</span>
          <select value={kind} onChange={(event) => setOutput({ kind: event.target.value as PictureKind })}>
            {pictureKinds.map((one) => (
              <option key={one} value={one}>
                {pictureNames[one]}
              </option>
            ))}
          </select>
        </label>
        <label className="select-field">
          <span>Longest side</span>
          <select
            value={preset ? long : "own"}
            onChange={(event) => {
              setOwn(event.target.value === "own");
              if (event.target.value !== "own") setOutput({ long: Number(event.target.value) });
            }}
          >
            {longSides.map((side) => (
              <option key={side} value={side}>
                {side} px
              </option>
            ))}
            <option value="own">Own size</option>
          </select>
        </label>
        {preset ? null : <NumberField label="Longest side" unit="px" min={longRange[0]} max={longRange[1]} value={long} onChange={(next) => setOutput({ long: next })} />}
        <p className="output-size" data-user-content="">
          <bdi dir="ltr">
            {width} × {height} px
          </bdi>
        </p>
        {largest !== null && long > largest ? <p className="output-note">{t("This device can take pictures of up to {count} px.", { count: largest })}</p> : null}
        {kind === "jpeg" && set.backdrop.kind === "none" ? <p className="output-note">JPEG replaces transparency with white.</p> : null}
      </div>
      <div className="output-more">
        <button type="button" className="btn btn-quiet" onClick={onFilm}>
          <Film size={18} aria-hidden="true" />
          Film
        </button>
        <button type="button" className="btn btn-quiet" onClick={onPage}>
          <FileCode size={18} aria-hidden="true" />
          360° page
        </button>
        <button type="button" className="btn btn-quiet" onClick={onList}>
          <ListChecks size={18} aria-hidden="true" />
          Shot list
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCopy} disabled={busy} title={t("Copy the picture to the clipboard")}>
          <Copy size={18} aria-hidden="true" />
          Copy
        </button>
        <SendMenu like={{ name: "photo.png", type: "image/png" }} make={make} className="btn btn-quiet" disabled={busy} />
      </div>
    </>
  );
}
