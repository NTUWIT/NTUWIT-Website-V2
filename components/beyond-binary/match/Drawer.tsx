"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/beyond-binary/cn";

/**
 * A sheet over a dimmed page, on the native <dialog>: the browser keeps focus inside, closes it on Escape
 * and gives focus back afterwards. Motion lives in beyond-binary.css (.drawer).
 */
export function Drawer({ open, onClose, label, side = "right", className, children }: { open: boolean; onClose: () => void; label: string; side?: "left" | "right"; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Start at the top of the sheet, without a focus ring around whatever happens to come first.
      (d.firstElementChild as HTMLElement).focus({ preventScroll: true });
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn("drawer overflow-hidden rounded-box bg-card text-ink", side === "left" && "drawer-left", className)}
    >
      <div tabIndex={-1} className="flex h-full flex-col outline-none">{children}</div>
    </dialog>
  );
}
