"use client";
import { Menu, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeProvider, useTheme } from "next-themes";
import { type ReactNode, useRef } from "react";
import { DesignSwitch } from "@/design/DesignSwitch";
import { Kit, LoadoutButton } from "@/kit";
import { loadout, name, source } from "./about";
import { LanguageMenu } from "./language";
import "./shell.css";

const pages = [
  { href: "/editor/", title: "Studio" },
  { href: "/guide/", title: "How it works" },
  { href: "/faq/", title: "FAQ" },
  { href: "/privacy/", title: "Privacy" },
] as const;

/** The ceiling rail of the studio: everything hangs from it. */
function Rail() {
  const { resolvedTheme, setTheme } = useTheme();
  const here = usePathname().replace(/\/?$/, "/");
  const menu = useRef<HTMLDivElement>(null);
  const links = (close?: () => void) =>
    pages.map(({ href, title }) => (
      <Link key={href} href={href} aria-current={here === href ? "page" : undefined} onClick={close}>
        {title}
      </Link>
    ));
  return (
    <header className="rail">
      <Link href="/" className="brand" translate="no">
        <img src="/kit/icons/scenestage.svg" alt="" width={32} height={32} />
        {name}
      </Link>
      <nav className="rail-pages" aria-label="Pages">
        {links()}
      </nav>
      <div className="rail-tools">
        <DesignSwitch here="new" />
        <LanguageMenu />
        <button type="button" className="rail-button" aria-label="Toggle theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun size={19} className="only-dark" aria-hidden="true" />
          <Moon size={19} className="only-light" aria-hidden="true" />
        </button>
        <button type="button" className="rail-button rail-menu" aria-label="Menu" popoverTarget="pages">
          <Menu size={20} aria-hidden="true" />
        </button>
        <LoadoutButton />
      </div>
      <div ref={menu} id="pages" popover="auto" className="drop">
        <nav aria-label="Menu">
          {links(() => menu.current?.hidePopover())}
          <DesignSwitch here="new" row />
        </nav>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" disableTransitionOnChange>
      <a href="#content" className="skip">
        Skip to the content
      </a>
      <Rail />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <footer className="floor">
        <p>Files stay on your device</p>
        <nav aria-label="More">
          <Link href="/privacy/">Privacy</Link>
          <Link href="/faq/">FAQ</Link>
          <a href={source}>View source</a>
          <a href={loadout} translate="no">
            Loadout
          </a>
        </nav>
      </footer>
      <Kit app="scenestage" pages={[{ href: "/", title: "Home" }, ...pages]} />
    </ThemeProvider>
  );
}
