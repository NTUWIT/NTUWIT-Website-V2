"use client";

import { MotionConfig } from "framer-motion";
import { createContext, useContext } from "react";

const NonceContext = createContext<string | undefined>(undefined);

export function NonceProvider({ nonce, children }: { nonce?: string; children: React.ReactNode }) {
  return (
    <NonceContext.Provider value={nonce}>
      {/* Framer injects a <style> for some layout features; hand it the nonce */}
      <MotionConfig nonce={nonce} reducedMotion="user">
        {children}
      </MotionConfig>
    </NonceContext.Provider>
  );
}

export const useNonce = () => useContext(NonceContext);

/** Scoped <style> element that always carries the CSP nonce. */
export function NonceStyle({ css }: { css: string }) {
  const nonce = useNonce();
  return <style nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: css }} />;
}
