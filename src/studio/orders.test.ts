import { expect, it } from "vitest";
import { checkOrders } from "./orders";

const shop = { id: "shop", on: true, name: "Shop", format: "1:1", long: 2000, kind: "jpeg", clear: false };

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
