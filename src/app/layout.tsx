import type { Metadata, Viewport } from "next";
import { Funnel_Display, Funnel_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { lookScript } from "@/look-script";
import { address, name, pictures, promise } from "./about";
import { LanguageRuntime } from "./language";
import { Shell } from "./shell";
import "./globals.css";
import "./stills.css";

const display = Funnel_Display({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-display" });
const text = Funnel_Sans({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-text" });

export const metadata: Metadata = {
  metadataBase: new URL(address),
  title: `Product photos from 3D models and mock-ups · ${name}`,
  description: promise,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: { title: name, description: promise, url: address, siteName: name, type: "website", images: pictures.openGraph },
  twitter: { card: "summary_large_image", images: pictures.twitter },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#BFD9DB" },
    { media: "(prefers-color-scheme: dark)", color: "#0C1518" },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed text, nothing from outside goes in */}
        <script dangerouslySetInnerHTML={{ __html: lookScript }} />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
