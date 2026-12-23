// Finds a place for files that come in together: models go onto the table,
// pictures onto the labels, or onto the paper behind the products.
import type { Ground } from "@/stage/ground";
import { firstSize } from "@/stage/label";
import { limits, type Product, type StageSet } from "@/stage/set";
import { sheetOf } from "@/stage/sheet";
import { addProduct, changeBackdrop, changeLabel } from "./changes";

export type Picture = { id: string; name: string; width: number; height: number; ground: Ground };
export type Place = {
  /** The product that is chosen. It gets the first picture. */
  picked: string | null;
  /** The visitor is working on the paper, so the first picture belongs there. */
  onPaper: boolean;
  /** Only the sample is on the table. Nobody needs it once their own model is here. */
  fresh: boolean;
};
export type Arranged = {
  set: StageSet;
  /** The names of everything that found no place. */
  left: string[];
  /** What to look at afterwards: a product, or the paper. */
  show: { product: string } | "paper" | null;
};

const takers = ({ products }: StageSet, picked: string | null): Product[] => {
  const all = products.filter(({ kind, dims }) => sheetOf(kind, dims));
  return [...all.filter(({ id }) => id === picked), ...all.filter(({ id }) => id !== picked)];
};
/** Whether the first picture goes onto the paper. Where no product takes a label, there is no other place. */
const paperFirst = (set: StageSet, { picked, onPaper }: Place): boolean => onPaper || !takers(set, picked).length;

/** How many models there is room for. */
export const roomForModels = (set: StageSet, { fresh }: Place): number => limits.products - (fresh ? 0 : set.products.length);
/** How many pictures there is room for: one on every label, and perhaps one on the paper. */
export const roomForPictures = (set: StageSet, place: Place): number => takers(set, place.picked).length + (paperFirst(set, place) ? 1 : 0);

/** Puts everything in its place at once, so that it is one step to undo. */
export function arrange(before: StageSet, models: readonly Product[], pictures: readonly Picture[], place: Place): Arranged {
  let set: StageSet = models.length && place.fresh ? { ...before, products: [] } : before;
  const left: string[] = [];
  let show: Arranged["show"] = null;
  for (const model of models) {
    if (set.products.length >= limits.products) left.push(model.name);
    else {
      set = addProduct(set, model);
      show = { product: model.id };
    }
  }
  const labels = takers(set, place.picked);
  let paper = paperFirst(set, place);
  for (const picture of pictures) {
    if (paper) {
      paper = false;
      set = changeBackdrop(set, { kind: "picture", picture: picture.id, size: 100, x: 0, y: 0 });
      show ??= "paper";
      continue;
    }
    const onto = labels.shift();
    const sheet = onto && sheetOf(onto.kind, onto.dims);
    if (!onto || !sheet) {
      left.push(picture.name);
      continue;
    }
    set = changeLabel(set, onto.id, { art: "picture", picture: picture.id, size: firstSize(sheet, picture, picture.ground), x: 0, y: 0, turn: 0 });
    show ??= { product: onto.id };
  }
  return { set, left, show };
}
