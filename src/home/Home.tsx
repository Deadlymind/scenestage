"use client";
import { useState } from "react";
import { StudioLink } from "@/parts/StudioLink";
import { ContactSheet } from "./ContactSheet";
import { Hero } from "./Hero";
import { Shapes } from "./Shapes";
import { Turntable } from "./Turntable";
import "./home.css";

const sheet: readonly (readonly [string, string])[] = [
  ["Pictures", "PNG, WebP and JPEG up to 4096 pixels, in five formats, with the background you built or with none at all"],
  ["Films", "One full turn as a WebM film, 2 to 20 seconds long and up to Full HD"],
  ["360° pages", "A single HTML file that turns by dragging and needs no connection"],
  ["Shot list", "Every angle in every size you need, taken in one go and packed into a ZIP, with a plan of the lights"],
  ["Products", "Bottle, can, box, phone, book and mug from measurements, or your own GLB model up to 60 MB"],
  ["Your files", "Pictures and models are worked on in this browser and never uploaded"],
];

export function Home() {
  const [turn, setTurn] = useState(0);
  return (
    <>
      <Hero turn={turn} onTurn={setTurn} />
      <Shapes />
      <ContactSheet turn={turn} />
      <Turntable />
      <section className="callsheet" aria-labelledby="callsheet-title">
        <h2 id="callsheet-title">What you take home</h2>
        <dl>
          {sheet.map(([name, what]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <StudioLink className="btn btn-main">Open the studio</StudioLink>
      </section>
    </>
  );
}
