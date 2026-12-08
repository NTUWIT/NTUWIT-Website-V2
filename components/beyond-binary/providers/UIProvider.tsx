"use client";

import type Lenis from "lenis";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

const subscribeStorage = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const readCookieChoice = (): "pending" | "accepted" | "custom" => {
  try {
    const v = localStorage.getItem("bb-cookies");
    return v === "accepted" || v === "custom" ? v : "pending";
  } catch {
    return "pending";
  }
};

export type ModalKind = "reel" | "book" | "mail" | "cookies" | null;

type UI = {
  introDone: boolean;
  setIntroDone: (v: boolean) => void;
  menuOpen: boolean;
  setMenuOpen: (v: boolean | ((p: boolean) => boolean)) => void;
  modal: ModalKind;
  openModal: (m: Exclude<ModalKind, null>) => void;
  closeModal: () => void;
  cookies: "pending" | "accepted" | "custom";
  setCookies: (v: "accepted" | "custom") => void;
  lenisRef: React.MutableRefObject<Lenis | null>;
  scrollTo: (target: string | number) => void;
};

const UIContext = createContext<UI | null>(null);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [introDone, setIntroDone] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  // the saved choice is read from storage without an effect; a choice made now overrides it
  const stored = useSyncExternalStore(subscribeStorage, readCookieChoice, () => "pending" as const);
  const [chosen, setCookiesState] = useState<UI["cookies"] | null>(null);
  const cookies = chosen ?? stored;
  const lenisRef = useRef<Lenis | null>(null);

  const setCookies = useCallback((v: "accepted" | "custom") => {
    setCookiesState(v);
    try {
      localStorage.setItem("bb-cookies", v);
    } catch {
      /* ignore */
    }
  }, []);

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
      cookies,
      setCookies,
      lenisRef,
      scrollTo,
    }),
    [introDone, menuOpen, modal, cookies, setCookies, scrollTo],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIProvider");
  return ctx;
}
