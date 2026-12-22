// What things are called. All of these are texts of the page, so they have translations.
import type { Backdrop, Finish, Floor, Kind, LampShape, Layout } from "./set";

export const kindNames: Record<Kind, string> = { bottle: "Bottle", can: "Can", box: "Box", phone: "Phone", book: "Book", mug: "Mug", camera: "Camera", headset: "Headset", vase: "Vase", model: "3D model" };
export const finishNames: Record<Finish, string> = { matt: "Matt", satin: "Satin", gloss: "Gloss", metal: "Metal", glass: "Glass" };
export const layoutNames: Record<Layout, string> = { stack: "Stacked", tower: "Upright", disc: "Round" };
export const lampNames: Record<LampShape, string> = { softbox: "Softbox", strip: "Strip light", round: "Round lamp", spot: "Spotlight" };
export const floorNames: Record<Floor["kind"], string> = { matt: "Matt", glossy: "Glossy", mirror: "Mirror" };
export const backdropNames: Record<Backdrop["kind"], string> = { paper: "Paper", fade: "Two colours", picture: "Picture", none: "Transparent" };

/** What the two painted parts of a product are called. */
export const partNames: Record<Kind, readonly [body: string, trim: string | null]> = {
  bottle: ["Bottle", "Cap"],
  can: ["Paint", null],
  box: ["Cardboard", null],
  phone: ["Back", "Frame"],
  book: ["Cover", "Paper"],
  mug: ["Outside", "Inside"],
  camera: ["Paint", null],
  headset: ["Paint", null],
  vase: ["Paint", null],
  model: ["Paint", null],
};
