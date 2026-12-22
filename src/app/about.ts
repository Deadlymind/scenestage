// What this site is called and how its pages describe themselves.
import type { Metadata } from "next";

export const name = "SceneStage";
export const address = "https://scenestage.deadlymind.com";
export const source = "https://github.com/Deadlymind/scenestage";
export const loadout = "https://deadlymind.com/en/loadout";
export const promise = "A photo studio for products in your browser: build a bottle, box, can or mug or open a 3D model, light it, turn it and save the picture.";

const card = { url: "/social/en.png", width: 1200, height: 630, alt: name };
export const pictures = { openGraph: [card], twitter: [card.url] };

/** Title and description of one page. */
export const about = (path: string, title: string, description: string): Metadata => ({
  title: `${title} · ${name}`,
  description,
  alternates: { canonical: path },
  openGraph: { title: `${title} · ${name}`, description, url: path, siteName: name, type: "website", images: pictures.openGraph },
});
