// Takes the still pictures that stand in for the live ones while the page is
// still loading. The site photographs itself, so that nothing jumps when the
// studio has developed its own picture. Only missing stills are taken: delete
// some in public/stage, run this, and copy the new ones over from e2e/.shots.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { lookIds } from "../src/stage/set";
import type { Theme } from "./site";

type Crop = { x: number; y: number; width: number; height: number };
const file = (part: string, look: string, theme: Theme) => `${part}-${look}${theme === "dark" ? "-dark" : ""}.webp`;
const missing = (name: string) => !existsSync(`public/stage/${name}`);

/** Opens the home page in a look, and lets the studio believe that it runs on a fast computer: then it develops every picture completely. */
async function open(page: Page, look: string, theme: Theme): Promise<void> {
  await page.setViewportSize({ width: 1700, height: 1300 });
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.addInitScript((id) => {
    localStorage.setItem("scenestage-look", id);
    const now = performance.now.bind(performance);
    performance.now = () => now() / 40;
  }, look);
  await page.goto("/");
  await page.addStyleTag({
    content: `
      .hero { display: block; height: 1300px; padding: 0; }
      .hero-words, .hero-desk, .hero-hint { display: none; }
      .hero-frame { position: absolute; left: calc(50% - 320px); top: calc(50% - 340.4px); width: 640px; height: 680.85px; }
      .film { grid-template-columns: repeat(3, 480px); }`,
  });
}

async function keep(page: Page, stage: string, name: string, width: number, crop?: Crop): Promise<void> {
  const picture = page.locator(stage).first();
  await picture.scrollIntoViewIfNeeded();
  await expect(picture).toHaveAttribute("data-state", "fine", { timeout: 420_000 });
  const data = await picture.locator("canvas").evaluate(
    async (canvas: HTMLCanvasElement, { width, crop }) => {
      const sharp = canvas.width / canvas.clientWidth;
      const from = crop ?? { x: 0, y: 0, width: canvas.clientWidth, height: canvas.clientHeight };
      const copy = document.createElement("canvas");
      copy.width = width;
      copy.height = Math.round((width * from.height) / from.width);
      const pen = copy.getContext("2d") as CanvasRenderingContext2D;
      pen.imageSmoothingQuality = "high";
      pen.drawImage(canvas, from.x * sharp, from.y * sharp, from.width * sharp, from.height * sharp, 0, 0, copy.width, copy.height);
      const blob = (await new Promise<Blob | null>((resolve) => copy.toBlob(resolve, "image/webp", 0.84))) as Blob;
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.readAsDataURL(blob);
      });
    },
    { width, crop },
  );
  mkdirSync("e2e/.shots", { recursive: true });
  writeFileSync(`e2e/.shots/${name}`, Buffer.from(data, "base64"));
}

for (const theme of ["light", "dark"] as const) {
  for (const look of lookIds) {
    const names = { hero: file("hero", look, theme), shapes: file("shapes", look, theme), turntable: file("turntable", look, theme) };
    test(`stills in ${look}, ${theme}`, async ({ page }) => {
      test.skip(!Object.values(names).some(missing), "all of them are there");
      test.setTimeout(900_000);
      await open(page, look, theme);
      // 2.6 by 2 times the photo, with the photo in the middle: as wide as the widest first screen.
      if (missing(names.hero)) await keep(page, ".hero-picture", names.hero, 1664, { x: (1700 - 1664) / 2, y: 10, width: 1664, height: 1280 });
      if (missing(names.shapes)) await keep(page, ".row-stage .stage", names.shapes, 1500);
      if (missing(names.turntable)) await keep(page, ".turntable-plate .stage", names.turntable, 960);
    });
  }

  test(`stills of the contact sheet, ${theme}`, async ({ page }) => {
    const wanted = lookIds.filter((look) => missing(file("look", look, theme)));
    test.skip(!wanted.length, "all of them are there");
    test.setTimeout(900_000);
    await open(page, "arctic", theme);
    for (const look of wanted) await keep(page, `.film-frame[data-look="${look}"] .stage`, file("look", look, theme), 440);
  });
}
