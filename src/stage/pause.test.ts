import { expect, it } from "vitest";
import { turns } from "./pause";

it("gives every piece of work its turn, one after another, also after a failure", async () => {
  const inTurn = turns();
  const order: string[] = [];
  const work = (name: string, time: number, fails = false) => async () => {
    order.push(`${name} begins`);
    await new Promise((resolve) => setTimeout(resolve, time));
    order.push(`${name} ends`);
    if (fails) throw new Error(`${name} is broken`);
    return name;
  };
  const all = await Promise.allSettled([inTurn(work("picture", 12)), inTurn(work("copy", 2, true)), inTurn(work("film", 0))]);
  expect(order).toEqual(["picture begins", "picture ends", "copy begins", "copy ends", "film begins", "film ends"]);
  expect(all.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
});
