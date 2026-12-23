import { afterEach, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { checkOrders, readOrders, toStore } from "./orders";

const shop = { id: "shop", on: true, name: "Shop", format: "1:1", long: 2000, kind: "jpeg", clear: false };

afterEach(() => setDictionary("en", {}));

it("lets the names it began with follow the language, and leaves the others alone", () => {
  const [first, ...others] = readOrders();
  expect([first, ...others].map(({ name }) => name)).toEqual(["Shop", "Story", "Banner", "Cut-out"]);
  const kept = JSON.parse(JSON.stringify(toStore([first, { ...others[0], name: "Instagram" }, { ...others[1], id: "own", name: "Banner" }])));
  expect(kept.map(({ name }: { name?: string }) => name)).toEqual([undefined, "Instagram", "Banner"]);
  setDictionary("de", { Shop: "Laden", Banner: "Werbebanner" });
  expect(checkOrders(kept)?.map(({ name }) => name)).toEqual(["Laden", "Instagram", "Banner"]);
  // Somebody has emptied a name. It stays empty, and the format takes its place in the file.
  expect(checkOrders([{ ...shop, name: "" }])?.[0].name).toBe("");
  // An older list has the English names in it.
  expect(checkOrders([shop])?.[0].name).toBe("Laden");
});

it("keeps a list that makes sense", () => {
  expect(checkOrders([shop, { ...shop, id: "cut", kind: "png", clear: true }])).toEqual([shop, { ...shop, id: "cut", kind: "png", clear: true }]);
});

it("repairs numbers and leaves out what it does not know", () => {
  expect(checkOrders([{ ...shop, long: 99999 }])?.[0].long).toBe(4096);
  expect(checkOrders([{ ...shop, long: 3 }])?.[0].long).toBe(200);
  // JPEG knows no transparency.
  expect(checkOrders([{ ...shop, clear: true }])?.[0].clear).toBe(false);
  expect(checkOrders([{ ...shop, format: "2:1" }, { ...shop, kind: "bmp" }, { ...shop, long: "wide" }, null, 7, shop])).toEqual([shop]);
  expect(checkOrders(Array.from({ length: 40 }, () => shop))).toHaveLength(8);
});

it("gives nothing for something else", () => {
  for (const value of [null, undefined, "list", {}, [], [{}]]) expect(checkOrders(value)).toBeNull();
});
