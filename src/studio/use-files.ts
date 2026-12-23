"use client";
// Models and pictures that come in: chosen, dropped, pasted or sent by another app.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { toast, useIntake } from "@/kit";
import { isModel, openModels, openPictures, tellLeft } from "@/parts/open-files";
import { usePicker } from "@/parts/use-picker";
import { files, modelTypes, pictureTypes } from "@/stage/files";
import { turns } from "@/stage/pause";
import { limits, type StageSet } from "@/stage/set";
import { arrange, type Place, roomForModels, roomForPictures } from "./arrivals";
import { changeProduct } from "./changes";

type Doing = {
  set: StageSet;
  change: (next: (before: StageSet) => StageSet) => void;
  /** False while the last set is still being fetched. */
  open: boolean;
  /** Only the sample is on the table. */
  fresh: boolean;
  /** The product that is chosen, which gets the next picture. */
  picked: string | null;
  /** The visitor is working on the paper, so a picture belongs there. */
  onPaper: boolean;
  pick: (id: string) => void;
  showPaper: () => void;
};
export type Opening = {
  /** Have to be somewhere on the page. */
  fields: readonly ReactNode[];
  /** Asks for models and pictures. */
  ask: () => void;
  /** Asks for models: new ones, or a new file for a product that is there. */
  askModel: (instead?: string) => void;
  labelWith: (id: string, file: File) => void;
  backdropWith: (file: File) => void;
};
/** Files that came in together, and what the visitor was working on then. */
type Batch = { arrived: readonly File[]; to: Omit<Place, "fresh"> };

/** A file that could not be stored is gone with the tab. Nobody should find that out tomorrow. */
const warn = () => {
  if (files.refused) toast.error(t("This browser could not keep the file."), { id: "refused", description: t("It is there until you close the tab.") });
};

export function useFiles({ set, change, open, fresh, picked, onPaper, pick, showPaper }: Doing): Opening {
  // Reading a large file takes a while. What counts is the set as it is afterwards.
  const now = useRef({ set, fresh });
  useEffect(() => {
    now.current = { set, fresh };
  });
  // Two drops in a row are worked off one after the other, so that neither takes the place of the other.
  const [inTurn] = useState(turns);

  const bring = async ({ arrived, to }: Batch) => {
    const place = (): Place => ({ ...to, fresh: now.current.fresh });
    const models = await openModels(arrived.filter(isModel), roomForModels(now.current.set, place()));
    const { set: soon } = arrange(now.current.set, models.opened, [], place());
    const pictures = await openPictures(arrived.filter((file) => !isModel(file)), roomForPictures(soon, place()));
    const left = [...models.left, ...pictures.left];
    if (!models.opened.length && !pictures.opened.length) {
      if (left.length) toast.error(t("There is room for {count} products. Remove one first.", { count: limits.products }));
      return;
    }
    warn();
    const there = place();
    const arranged = arrange(now.current.set, models.opened, pictures.opened, there);
    change((before) => arrange(before, models.opened, pictures.opened, there).set);
    // The next files may be here before the page is drawn again.
    now.current = { set: arranged.set, fresh: false };
    if (arranged.show === "paper") showPaper();
    else if (arranged.show) pick(arranged.show.product);
    tellLeft([...left, ...arranged.left]);
  };
  const replace = async (file: File, id: string) => {
    const { opened } = await openModels([file], 1);
    if (!opened.length) return;
    warn();
    const [{ file: stored, name, shape }] = opened;
    change((before) => changeProduct(before, id, { file: stored, name, shape }));
  };

  // Files from another app can be here before the last set is back on the table. Then they wait.
  const [waiting, setWaiting] = useState<readonly Batch[]>([]);
  const to = { picked, onPaper };
  const intake = useIntake({
    accept: `${modelTypes},${pictureTypes}`,
    multiple: true,
    dropText: t("Drop a 3D model to put it on the table, or a picture for the label"),
    onFiles: (arrived) => setWaiting((before) => [...before, { arrived, to }]),
  });
  useEffect(() => {
    if (!open || !waiting.length) return;
    setWaiting([]);
    for (const batch of waiting) void inTurn(() => bring(batch));
  });

  const replaced = useRef("");
  const models = usePicker(modelTypes, (arrived) => void inTurn(() => bring({ arrived, to })), true);
  const model = usePicker(modelTypes, ([file]) => void inTurn(() => replace(file, replaced.current)));
  return {
    fields: [intake.field, models.field, model.field],
    ask: intake.pick,
    askModel: (instead) => {
      if (instead === undefined) {
        models.pick();
        return;
      }
      replaced.current = instead;
      model.pick();
    },
    labelWith: (id, file) => void inTurn(() => bring({ arrived: [file], to: { picked: id, onPaper: false } })),
    backdropWith: (file) => void inTurn(() => bring({ arrived: [file], to: { picked: null, onPaper: true } })),
  };
}
