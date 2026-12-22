// Takes the still pictures that stand in for the live ones: until the studio
// has opened, on devices without a graphics chip, and where 3D is not possible
// at all. The site photographs itself, so nothing jumps when its own picture
// is there. To take one again, take it off the list below, run the tests, and
// copy the new one from e2e/.shots to public/stage.
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { type LookId, lookIds } from "../src/stage/set";
import { withGraphics } from "./graphics";
import type { Theme } from "./site";

type Crop = { x: number; y: number; width: number; height: number };
type Part = { at: string; stage: (look: LookId) => string; width: number; crop?: Crop; style?: string };
const parts: Record<string, Part> = {
  // 2.6 by 2 times the photo, with the photo in the middle: as wide as the widest first screen.
  hero: {
    at: "/",
    stage: () => ".hero-picture",
    width: 1664,
    crop: { x: (1700 - 1664) / 2, y: 10, width: 1664, height: 1280 },
    style: `
      .hero { display: block; height: 1300px; padding: 0; }
      .hero-words, .hero-desk, .hero-hint { display: none; }
      .hero-frame { position: absolute; left: calc(50% - 320px); top: calc(50% - 340.4px); width: 640px; height: 680.85px; }`,
  },
  // 1.6 by 1.07 times the photo.
  studio: { at: "/editor/", stage: () => ".viewfinder-stage", width: 1120, style: ".studio-set { position: fixed; inset: 0 auto auto 0; z-index: 9; width: 1120px; height: 752px; }" },
  shapes: { at: "/", stage: () => ".row-stage .stage", width: 1500 },
  turntable: { at: "/", stage: () => ".turntable-plate .stage", width: 960 },
  look: { at: "/", stage: (look) => `.film-frame[data-look="${look}"] .stage`, width: 440, style: ".film { grid-template-columns: 480px; }" },
};
/** The guide has sets of its own, which do not follow the look of the site. */
const guide: Record<string, string> = {
  ...Object.fromEntries(["table", "label", "lamps", "angle"].map((step) => [`step-${step}`, `.step[data-step="${step}"] .stage`])),
  ...Object.fromEntries(["soft", "low", "edge"].map((lesson) => [`lesson-${lesson}`, `.lesson[data-lesson="${lesson}"] .stage`])),
};
type Still = { name: string; look: LookId; theme: Theme; part: Part };
const file = ({ name, theme }: Still) => `${name}${theme === "dark" ? "-dark" : ""}.webp`;

const all = (["light", "dark"] as const).flatMap((theme): Still[] => [
  ...lookIds.flatMap((look) => Object.entries(parts).map(([part, how]) => ({ name: `${part}-${look}`, look, theme, part: how }))),
  ...Object.entries(guide).map(([name, stage]) => ({ name, look: "arctic" as const, theme, part: { at: "/guide/", stage: () => stage, width: name.startsWith("step") ? 480 : 1000, style: ".step { width: 480px; } .lesson-picture { position: relative; width: 1000px; }" } })),
]);
/** Stills that show the light as it is now. The others are taken again, as many as there is time for. */
const fresh = new Set<string>([
  ...["arctic-dark", "arctic", "daylight", "mint", "plum"].map((one) => `hero-${one}.webp`),
  ...["edge-dark", "edge", "low-dark", "low", "soft-dark", "soft"].map((one) => `lesson-${one}.webp`),
  ...["arctic-dark", "arctic", "daylight-dark", "daylight", "midnight-dark", "midnight", "mint-dark", "mint", "plum-dark", "plum", "studio-dark", "studio"].map((one) => `look-${one}.webp`),
  ...["arctic-dark", "arctic", "daylight", "mint", "plum", "studio-dark"].map((one) => `shapes-${one}.webp`),
  ...["angle-dark", "angle", "label-dark", "label", "lamps-dark", "lamps", "table-dark", "table"].map((one) => `step-${one}.webp`),
  ...["arctic-dark", "arctic", "daylight", "mint", "plum"].map((one) => `studio-${one}.webp`),
  ...["arctic-dark", "arctic", "daylight", "mint", "plum", "studio-dark"].map((one) => `turntable-${one}.webp`),
]);
const missing = (still: Still) => !existsSync(`public/stage/${file(still)}`);
const wanted = all.filter((still) => missing(still) || !fresh.has(file(still)));
// What is missing comes first, then what a new visitor sees.
const rank = (still: Still) => (missing(still) ? 4 : 0) + (/^step-(table|label)/.test(still.name) ? 2 : 0) + (still.look === "arctic" || still.name.startsWith("look") ? 1 : 0);
wanted.sort((a, b) => rank(b) - rank(a));

for (const still of wanted) {
  const { look, theme } = still;
  test(`takes the still ${file(still)}`, async ({ page }) => {
    test.skip(existsSync("out/index.html") && Date.now() - statSync("out/index.html").mtimeMs > 10 * 60_000, "no time left in this run");
    test.setTimeout(420_000);
    const { at, stage, width, crop, style } = still.part;
    await page.setViewportSize({ width: 1700, height: 1300 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await withGraphics(page);
    await page.addInitScript((id) => localStorage.setItem("scenestage-look", id), look);
    await page.goto(at);
    const picture = page.locator(stage(look)).first();
    if (style) await page.addStyleTag({ content: style });
    // No other set on the page may take any time.
    await picture.evaluate((element) => {
      const holders = "section, article, li, .film-frame";
      for (let one: Element | null = element; one && one.id !== "content"; one = one.parentElement) {
        if (!one.matches(holders)) continue;
        for (const other of one.parentElement?.children ?? []) if (other !== one && other instanceof HTMLElement && other.matches(holders)) other.style.display = "none";
      }
    });
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toHaveAttribute("data-state", "fine", { timeout: 400_000 });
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
        const blob = (await new Promise<Blob | null>((resolve) => copy.toBlob(resolve, "image/webp", 0.86))) as Blob;
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.readAsDataURL(blob);
        });
      },
      { width, crop },
    );
    mkdirSync("e2e/.shots", { recursive: true });
    writeFileSync(`e2e/.shots/${file(still)}`, Buffer.from(data, "base64"));
  });
}
