"use client";

import { cn } from "@/lib/beyond-binary/cn";
import { Roll } from "./Roll";

type Variant = "glass" | "dark" | "pink" | "night-soft";

const variants: Record<Variant, string> = {
  glass: "glass text-white",
  dark: "bg-night text-white hover:bg-night-soft",
  pink: "bg-pink text-white hover:bg-pink-deep",
  "night-soft": "bg-night-soft text-white hover:bg-pink",
};

type Props = {
  label: string;
  variant?: Variant;
  className?: string;
  size?: "md" | "sm";
  arrow?: boolean;
  onClick?: () => void;
  href?: string;
  type?: "button" | "submit";
};

/** c-button: 10px radius, 16/32 padding, rolling label. */
export function Button({ label, variant = "dark", className, size = "md", arrow, onClick, href, type = "button" }: Props) {
  const cls = cn(
    "group relative inline-flex items-center justify-center rounded-btn leading-[0.9] transition-colors duration-500 ease-out-cubic",
    size === "md" ? "px-8 py-4 text-p4 max-md:px-6 max-md:py-[14px] max-md:text-[15px]" : "px-5 py-3 text-[14px]",
    variants[variant],
    className,
  );
  // Reference behaviour: label flickers and an arrow slides in on hover
  const inner = (
    <>
      <Roll text={label} />
      {arrow ? (
        <ArrowRight className="ml-2 h-3 w-3" />
      ) : (
        <span className="ml-0 inline-flex w-0 -translate-x-1 overflow-hidden opacity-0 transition-all duration-500 ease-out-cubic group-hover:ml-2 group-hover:w-3 group-hover:translate-x-0 group-hover:opacity-100">
          <ArrowRight className="h-3 w-3 shrink-0" />
        </span>
      )}
    </>
  );
  if (href)
    return (
      <a
        href={href}
        className={cls}
        onClick={onClick}
        {...(/^https?:/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {inner}
      </a>
    );
  return (
    <button type={type} className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}

/** Arrow that slides in beside a label when the parent `.group` is hovered. */
export function HoverArrow() {
  return (
    <span className="ml-0 inline-flex w-0 -translate-x-1 overflow-hidden opacity-0 transition-all duration-500 ease-out-cubic group-hover:ml-2 group-hover:w-3 group-hover:translate-x-0 group-hover:opacity-100">
      <ArrowRight className="h-3 w-3 shrink-0" />
    </span>
  );
}

export function ArrowRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" fill="none" className={className} aria-hidden="true">
      <path d="M1 7h12M7.5 1.5 13 7l-5.5 5.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ArrowUpRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" fill="none" className={className} aria-hidden="true">
      <path d="M1.5 8.5 8.5 1.5M2.5 1.5h6v6" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/** c-button-circle: 48px round glass button with an arrow. */
export function CircleButton({
  className,
  icon = "right",
  tone = "dark",
  label,
  onClick,
}: {
  className?: string;
  icon?: "right" | "up-right";
  tone?: "dark" | "glass" | "light" | "outline";
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        /\b(absolute|fixed)\b/.test(className ?? "") ? "" : "relative",
        "grid h-12 w-12 place-items-center overflow-hidden rounded-full text-white transition-all duration-500 ease-out-cubic hover:scale-110",
        tone === "dark" && "glass-dark",
        tone === "glass" && "glass",
        tone === "light" && "bg-white/20",
        tone === "outline" && "border border-white/50 hover:border-white hover:bg-white/10",
        className,
      )}
    >
      {icon === "right" ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3 w-3" />}
    </button>
  );
}
