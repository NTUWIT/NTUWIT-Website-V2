import { MOOD_WORD, type Mood } from "@/lib/elevate/mood";

import { SPRITES, spriteId, type SpriteSize } from "./sprites";

/** The phoenix in a mood, at a fixed box. Static, so reduced motion needs nothing extra. Mood is always named in words too. */
export function Phoenix({ mood, size = "card", className }: { mood: Mood; size?: SpriteSize; className?: string }) {
  const id = spriteId(mood, size);
  const def = SPRITES[id];
  const box = { width: def.w, height: def.h };
  if (def.src) {
    // eslint-disable-next-line @next/next/no-img-element -- fixed-size sprite; next/image would resample it
    return <img src={def.src} alt={`Phoenix, ${MOOD_WORD[mood]}`} width={def.w} height={def.h} className={className} style={box} />;
  }
  return (
    <div role="img" aria-label={`Phoenix, ${MOOD_WORD[mood]}`} data-sprite={id} style={box}
      className={`flex shrink-0 items-center justify-center rounded-md border border-dashed border-[var(--el-orchid)] text-center text-[10px] leading-tight text-[var(--el-ink-3)] ${className ?? ""}`}>
      {def.w >= 96 ? id : null}
    </div>
  );
}
