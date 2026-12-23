"use client";

import type Lenis from "lenis";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { HOME_PATH } from "@/lib/beyond-binary/data";

export type ModalKind = "reel" | "book" | "mail" | null;

type UI = {
  introDone: boolean;
  setIntroDone: (v: boolean) => void;
  menuOpen: boolean;
  setMenuOpen: (v: boolean | ((p: boolean) => boolean)) => void;
  modal: ModalKind;
  openModal: (m: Exclude<ModalKind, null>) => void;
  closeModal: () => void;
  lenisRef: React.MutableRefObject<Lenis | null>;
  scrollTo: (target: string | number) => void;
  /** Follow a nav entry: scroll if its section is on this page, otherwise load the page it lives on. */
  navigate: (href: string) => void;
};

/** The real address behind a nav entry, so links open correctly in a new tab too. */
export const navHref = (href: string) => (href === "#top" ? HOME_PATH : href.startsWith("#") ? `${HOME_PATH}${href}` : href);

const UIContext = createContext<UI | null>(null);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [introDone, setIntroDone] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Lock smooth scroll while a modal is open
  useEffect(() => {
    const l = lenisRef.current;
    if (!l) return;
    if (modal) l.stop();
    else if (introDone) l.start();
  }, [modal, introDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const scrollTo = useCallback((target: string | number) => {
    const l = lenisRef.current;
    if (l) l.scrollTo(target as never, { duration: 1.6, offset: 0 });
    else if (typeof target === "number") window.scrollTo({ top: target, behavior: "smooth" });
    else document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const pathname = usePathname();
  const navigate = useCallback(
    (href: string) => {
      setMenuOpen(false);
      if (href.startsWith("#") && pathname === HOME_PATH) scrollTo(href);
      else if (href === pathname) scrollTo(0);
      else window.location.assign(navHref(href));
    },
    [pathname, scrollTo],
  );

  const value = useMemo<UI>(
    () => ({
      introDone,
      setIntroDone,
      menuOpen,
      setMenuOpen,
      modal,
      openModal: (m) => {
        setMenuOpen(false);
        setModal(m);
      },
      closeModal: () => setModal(null),
      lenisRef,
      scrollTo,
      navigate,
    }),
    [introDone, menuOpen, modal, scrollTo, navigate],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIProvider");
  return ctx;
}
