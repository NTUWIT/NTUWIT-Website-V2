"use client";

import type Lenis from "lenis";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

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
};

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
    }),
    [introDone, menuOpen, modal, scrollTo],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIProvider");
  return ctx;
}
