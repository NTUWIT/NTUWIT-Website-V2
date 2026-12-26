import { cn } from "@/lib/beyond-binary/cn";

const FILLS = ["fill-pink-glow", "fill-peach-glow", "fill-dusk-glow", "fill-ember", "fill-pink-soft", "fill-night-glow"];
const DARK_TEXT = new Set(["fill-peach-glow", "fill-dusk-glow", "fill-pink-soft"]);

/** One of the site's gradients, always the same one for the same person. */
function fillFor(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FILLS[h % FILLS.length]!;
}

/**
 * A person's photo in black and white, so every face belongs to the same set, or their initial on their own
 * gradient. Size it with className.
 */
export function Portrait({ name, src, seed, className, small }: { name: string; src: string | null; seed: string; className?: string; small?: boolean }) {
  const fill = fillFor(seed);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid place-items-center overflow-hidden font-light leading-none tracking-[-0.05em]",
        fill,
        small && "fill-sm",
        DARK_TEXT.has(fill) ? "text-ink" : "text-white",
        className,
      )}
    >
      {src ? (
        // Hosted by Clerk; next/image would need remotePatterns for photos that are already small.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover grayscale" />
      ) : (
        name.trim().slice(0, 1).toUpperCase() || "?"
      )}
    </span>
  );
}
