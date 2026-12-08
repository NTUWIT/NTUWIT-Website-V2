import { cn } from "@/lib/beyond-binary/cn";

/**
 * Three-pointed star mark with smooth, curved arms. STAR_PATH_UNIT is stretched to a 0..1 box for the intro
 * clip-path; STAR_ASPECT (width / height) restores its true proportions.
 */
export const STAR_ASPECT = 1.155;
export const STAR_PATH_UNIT =
  "M0.5 0 C0.5 0.5333 0.6 0.7333 1 1 C0.6 0.7333 0.4 0.7333 0 1 C0.4 0.7333 0.5 0.5333 0.5 0 Z";
const STAR_PATH =
  "M0.5775 0 C0.5775 0.5333 0.693 0.7333 1.155 1 C0.693 0.7333 0.462 0.7333 0 1 C0.462 0.7333 0.5775 0.5333 0.5775 0 Z";

export function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1.155 1" className={cn("inline-block h-[0.8em] w-auto", className)} aria-hidden="true">
      <path d={STAR_PATH} fill="currentColor" />
    </svg>
  );
}

/** Event wordmark: "Beyond [star] Binary". */
export function Logo({ className, flagClassName }: { className?: string; flagClassName?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[2px] text-[17px] font-medium leading-none tracking-[-0.035em]",
        className,
      )}
    >
      Beyond
      <Star className={cn("mx-[3px] h-[1.05em] translate-y-[-0.06em]", flagClassName ?? "text-pink")} />
      Binary
    </span>
  );
}
