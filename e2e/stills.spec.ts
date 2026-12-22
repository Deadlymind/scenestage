// Takes the still pictures that stand in for the live ones: until the studio
// has opened, on devices without a graphics chip, and where 3D is not possible
// at all. The site photographs itself, so nothing jumps when its own picture
// is there. Only missing stills are taken. To take one again, delete it in
// public/stage, run the tests, and copy the new one over from e2e/.shots.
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

/** Stills that were taken with the light as it is now. */
const fresh = new Set(
  `look-arctic look-arctic-dark look-daylight look-daylight-dark look-midnight look-midnight-dark look-mint look-mint-dark look-plum look-plum-dark look-studio look-studio-dark shapes-arctic shapes-arctic-dark shapes-daylight shapes-daylight-dark shapes-midnight shapes-midnight-dark shapes-mint shapes-mint-dark shapes-plum shapes-plum-dark studio-arctic studio-arctic-dark studio-daylight studio-daylight-dark studio-midnight studio-midnight-dark studio-mint studio-mint-dark studio-plum studio-plum-dark turntable-arctic turntable-arctic-dark turntable-daylight turntable-daylight-dark turntable-midnight turntable-mint turntable-mint-dark turntable-plum turntable-plum-dark`
    .split(" ")
    .map((name) => `${name}.webp`),
);
const all = (["light", "dark"] as const).flatMap((theme): Still[] => [
  ...lookIds.flatMap((look) => Object.entries(parts).map(([part, how]) => ({ name: `${part}-${look}`, look, theme, part: how }))),
  ...Object.entries(guide).map(([name, stage]) => ({ name, look: "arctic" as const, theme, part: { at: "/guide/", stage: () => stage, width: name.startsWith("step") ? 480 : 1000, style: ".step { width: 480px; } .lesson-picture { position: relative; width: 1000px; }" } })),
]);
const wanted = all.filter((still) => !fresh.has(file(still)) || !existsSync(`public/stage/${file(still)}`));
// What a new visitor sees comes first.
const first = ({ name, look }: Still) => Number(look === "arctic" || name.startsWith("look"));
wanted.sort((a, b) => first(b) - first(a));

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
