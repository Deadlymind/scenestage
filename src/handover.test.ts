import { expect, test, vi } from "vitest";
import { staged } from "@/stage/looks";
import { product } from "@/stage/set";
import { handOver, takeOver } from "./handover";

const refuse = vi.hoisted(() => () => Promise.reject(new Error("This browser stores nothing.")));
vi.mock("@/kit", () => ({ readKey: refuse, writeKey: refuse, removeKey: refuse }));

test("a set reaches the studio once, also where nothing can be stored", async () => {
  const set = staged([product("mug")], "mint", "bright");
  await handOver(set, "film");
  expect(await takeOver()).toEqual({ set, task: "film" });
  expect(await takeOver()).toBeNull();
});
