"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/beyond-binary/cn";

export type MediaHandle = { play: () => void; pause: () => void };

type Props = {
  /** Tailwind bg class for the plain placeholder container */
  fill?: string;
  /** Drop a real asset in /public/media and pass it here */
  src?: string;
  poster?: string;
  kind?: "video" | "image";
  /** autoplay loop (hero/footer) vs. play-on-hover (project cards) */
  autoPlay?: boolean;
  preload?: "auto" | "metadata" | "none";
  className?: string;
  label?: string;
  /** gradient class laid lightly over the media (soft-light tint + thin veil) */
  overlay?: string;
  children?: React.ReactNode;
};

/**
 * Placeholder media container. Renders a plain colour block until `src` is given,
 * then a muted looping <video> (or <img>) that fills the box with object-cover.
 */
export const MediaSlot = forwardRef<MediaHandle, Props>(function MediaSlot(
  { fill = "fill-pink-soft", src, poster, kind = "video", autoPlay = true, preload = "metadata", className, label, overlay, children },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useImperativeHandle(ref, () => ({
    play: () => void videoRef.current?.play().catch(() => {}),
    pause: () => videoRef.current?.pause(),
  }));

  useEffect(() => {
    if (autoPlay) videoRef.current?.play().catch(() => {});
  }, [autoPlay, src]);

  return (
    <div className={cn(/\b(absolute|fixed|sticky)\b/.test(className ?? "") ? "" : "relative", "overflow-hidden", fill, className)} data-media-slot={label ?? ""}>
      {src && kind === "video" && (
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          muted
          loop
          playsInline
          preload={preload}
          autoPlay={autoPlay}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {src && kind === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {src && overlay && (
        <div aria-hidden="true" className={cn("media-tint", overlay)} />
      )}
      {children}
    </div>
  );
});
