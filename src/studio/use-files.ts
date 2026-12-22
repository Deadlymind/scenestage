"use client";
// Models and pictures that come in: chosen, dropped, pasted or sent by another app.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { toast, useIntake } from "@/kit";
import { complain } from "@/parts/complain";
import { usePicker } from "@/parts/use-picker";
import { files, modelTypes, pictureTypes } from "@/stage/files";
import { firstSize } from "@/stage/label";
import { limits, type Product, product, type StageSet } from "@/stage/set";
import { sheetOf } from "@/stage/sheet";
import { addProduct, changeBackdrop, changeLabel, changeProduct } from "./changes";

type Doing = {
  set: StageSet;
  change: (next: (before: StageSet) => StageSet) => void;
  /** False while the last set is still being fetched. */
  open: boolean;
  /** Only the sample is on the table. Nobody needs it once their own model is here. */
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
  fields: readonly [any: ReactNode, model: ReactNode];
  /** Asks for a model or a picture. */
  ask: () => void;
  /** Asks for a model: a new one, or a new file for a product that is there. */
  askModel: (instead?: string) => void;
  labelWith: (id: string, file: File) => void;
  backdropWith: (file: File) => void;
};

/** A file that could not be stored is gone with the tab. Nobody should find that out tomorrow. */
const warn = () => {
  if (files.refused) toast.error(t("This browser could not keep the file."), { id: "refused", description: t("It is there until you close the tab.") });
};
const takesLabel = (one: Product | undefined): one is Product => one !== undefined && sheetOf(one.kind, one.dims) !== null;

export function useFiles({ set, change, open, fresh, picked, onPaper, pick, showPaper }: Doing): Opening {
  // Reading a large file takes a while. What counts is the set as it is afterwards.
  const now = useRef({ set, fresh });
  useEffect(() => {
    now.current = { set, fresh };
  });

  const openModel = async (file: File, instead?: string) => {
    try {
      if (!instead && !now.current.fresh && now.current.set.products.length >= limits.products) {
        toast.error(t("There is room for {count} products. Remove one first.", { count: limits.products }));
        return;
      }
      const id = await files.add(file);
      const model = files.model(id);
      if (!model) return;
      warn();
      const name = file.name.replace(/\.glb$/i, "");
      if (instead) {
        change((before) => changeProduct(before, instead, { file: id, name, shape: model.shape }));
        return;
      }
      const added = product("model", { file: id, name, shape: model.shape });
      const alone = now.current.fresh;
      change((before) => addProduct(alone ? { ...before, products: [] } : before, added));
      pick(added.id);
    } catch (error) {
      complain("This model could not be opened.", error, "Could not read this model. Check that it is an uncompressed GLB with embedded textures.");
    }
  };
  const openPicture = async (file: File, onto: Product | "backdrop") => {
    try {
      const id = await files.add(file);
      const picture = files.picture(id);
      if (!picture) return;
      warn();
      const sheet = onto === "backdrop" ? null : sheetOf(onto.kind, onto.dims);
      if (onto === "backdrop" || !sheet) {
        change((before) => changeBackdrop(before, { kind: "picture", picture: id, size: 100, x: 0, y: 0 }));
        showPaper();
        return;
      }
      change((before) => changeLabel(before, onto.id, { art: "picture", picture: id, size: firstSize(sheet, picture), x: 0, y: 0, turn: 0 }));
      pick(onto.id);
    } catch (error) {
      complain("This picture could not be opened.", error, "Save it as PNG or JPEG and try again.");
    }
  };

  // A file from another app can be here before the last set is back on the table. Then it waits.
  const [waiting, setWaiting] = useState<File | null>(null);
  const intake = useIntake({
    accept: `${modelTypes},${pictureTypes}`,
    dropText: t("Drop a 3D model to put it on the table, or a picture for the label"),
    onFiles: ([file]) => setWaiting(file),
  });
  useEffect(() => {
    if (!open || !waiting) return;
    setWaiting(null);
    if (/\.glb$/i.test(waiting.name)) void openModel(waiting);
    else void openPicture(waiting, onPaper ? "backdrop" : ([set.products.find(({ id }) => id === picked), ...set.products].find(takesLabel) ?? "backdrop"));
  });

  const instead = useRef<string | undefined>(undefined);
  const models = usePicker(modelTypes, (file) => void openModel(file, instead.current));
  return {
    fields: [intake.field, models.field],
    ask: intake.pick,
    askModel: (id) => {
      instead.current = id;
      models.pick();
    },
    labelWith: (id, file) => {
      const one = set.products.find((each) => each.id === id);
      if (one) void openPicture(file, one);
    },
    backdropWith: (file) => void openPicture(file, "backdrop"),
  };
}
