import { expect, it } from "vitest";
import { trio } from "@/home/sets";
import { staged } from "@/stage/looks";
import { limits, type Product, product } from "@/stage/set";
import { arrange, type Picture, roomForModels, roomForPictures } from "./arrivals";

const sample = staged(trio, "arctic");
const model = (name: string): Product => product("model", { id: `id-${name}`, file: `file-${name}`, name });
const picture = (name: string): Picture => ({ id: `file-${name}`, name, width: 300, height: 100, ground: "clear" });
const nowhere = { picked: null, onPaper: false, fresh: false };

it("puts every model on the table, up to the limit, and names the others", () => {
  const models = ["a", "b", "c", "d", "e", "f", "g", "h"].map(model);
  // The sample makes room for the visitor's own things.
  const fresh = arrange(sample, models, [], { ...nowhere, fresh: true });
  expect(fresh.set.products.map(({ name }) => name).sort()).toEqual(["a", "b", "c", "d", "e", "f"]);
  expect(fresh.left).toEqual(["g", "h"]);
  expect(fresh.show).toEqual({ product: "id-f" });
  expect(roomForModels(sample, { ...nowhere, fresh: true })).toBe(limits.products);
  // What somebody has set up themselves stays.
  const later = arrange(sample, models, [], nowhere);
  expect(later.set.products).toHaveLength(limits.products);
  expect(later.set.products.filter(({ name }) => name).map(({ name }) => name)).toEqual(["a", "b", "c"]);
  expect(later.left).toEqual(["d", "e", "f", "g", "h"]);
  expect(roomForModels(sample, nowhere)).toBe(3);
});

it("gives every picture a label of its own, the chosen product first", () => {
  const { set, left, show } = arrange(sample, [], ["1", "2", "3", "4"].map(picture), { ...nowhere, picked: "can" });
  expect(Object.fromEntries(set.products.map(({ id, label }) => [id, label.picture]))).toEqual({ can: "file-1", box: "file-2", bottle: "file-3" });
  expect(set.products.every(({ label }) => label.art === "picture")).toBe(true);
  expect(left).toEqual(["4"]);
  expect(show).toEqual({ product: "can" });
  expect(set.backdrop).toEqual(sample.backdrop);
  expect(roomForPictures(sample, { ...nowhere, picked: "can" })).toBe(3);
});

it("puts a picture on the paper when somebody works there, or when nothing else takes one", () => {
  const onPaper = arrange(sample, [], ["1", "2"].map(picture), { ...nowhere, picked: "box", onPaper: true });
  expect(onPaper.set.backdrop).toMatchObject({ kind: "picture", picture: "file-1" });
  expect(onPaper.set.products.map(({ label }) => label.picture)).toEqual(["file-2", null, null]);
  expect(onPaper.show).toBe("paper");
  expect(roomForPictures(sample, { ...nowhere, onPaper: true })).toBe(4);

  // A model and its background, dropped together on the untouched sample.
  const together = arrange(sample, [model("shoe")], ["beach", "park"].map(picture), { ...nowhere, picked: "bottle", fresh: true });
  expect(together.set.products.map(({ name }) => name)).toEqual(["shoe"]);
  expect(together.set.backdrop.picture).toBe("file-beach");
  expect(together.left).toEqual(["park"]);
  expect(together.show).toEqual({ product: "id-shoe" });
});

it("leaves the set as it is when nothing comes in", () => {
  expect(arrange(sample, [], [], nowhere)).toEqual({ set: sample, left: [], show: null });
});
