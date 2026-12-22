import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { lessons, steps } from "@/guide/lessons";

const there = readdirSync("public/stage");
const styles = readFileSync("src/app/stills.css", "utf8");
const named = [...steps.map(({ still }) => still), ...lessons.map(({ id }) => `lesson-${id}`)];
const asked = new Set([...[...styles.matchAll(/\/stage\/([\w-]+\.webp)/g)].map(([, name]) => name), ...named.flatMap((name) => [`${name}.webp`, `${name}-dark.webp`])]);

it("has every finished picture that a page asks for, and no other", () => {
  expect([...asked].filter((name) => !there.includes(name))).toEqual([]);
  expect(there.filter((name) => !asked.has(name))).toEqual([]);
});
