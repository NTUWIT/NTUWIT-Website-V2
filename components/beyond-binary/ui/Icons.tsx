import { cn } from "@/lib/beyond-binary/cn";

const PATHS = {
  close: "M5 5l14 14M19 5 5 19",
  back: "M14.5 5.5 8 12l6.5 6.5",
  chevron: "M5.5 9 12 15.5 18.5 9",
  check: "M4.5 12.5 10 18 19.5 7",
  up: "M12 19.5v-15M5.5 11 12 4.5 18.5 11",
  alert: "M12 5v9M12 18.4v.1",
  pencil: "M4.5 19.5l.9-4L16 4.9a1.8 1.8 0 0 1 2.6 0l.5.5a1.8 1.8 0 0 1 0 2.6L8.5 18.6l-4 .9ZM14 7l3 3",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7M10.3 10.5v5.5M13.7 10.5v5.5",
  lock: "M6 11h12v8.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  chat: "M4.5 5.5h15v10.5h-8l-4 3.5V16h-3z",
  moon: "M19 14.2A7.6 7.6 0 0 1 9.8 5a7.6 7.6 0 1 0 9.2 9.2Z",
  shield: "M12 3.5 5 6v5.5c0 4.3 2.9 7.6 7 9 4.1-1.4 7-4.7 7-9V6l-7-2.5ZM9 12l2.2 2.2L15.2 10",
  gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM9 19.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z",
  laptop: "M6 5.5h12v9.5H6zM3 18.5h18",
  phone: "M8 3.5h8v17H8zM11 17.8h2",
  out: "M10 5H5v14h5M14 8l4 4-4 4M18 12H9",
  download: "M12 4.5V15M7.5 11 12 15.5 16.5 11M5 19.5h14",
  flag: "M6 20.5v-16h11l-2 4 2 4H6",
  block: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM6.4 6.4l11.2 11.2",
  eye: "M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  enter: "M18.5 6v7.5h-12M10 9.5l-4 4 4 4",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className, width = 1.75 }: { name: IconName; className?: string; width?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("shrink-0", className ?? "h-5 w-5")}>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The one way to close a panel. 44px, so it is easy to hit with a thumb. */
export function CloseButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close" className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-btn text-white transition-colors duration-300 glass hover:bg-night", className)}>
      <Icon name="close" className="h-[18px] w-[18px]" />
    </button>
  );
}
