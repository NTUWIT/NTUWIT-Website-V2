import { MOODS, type Mood } from "@/lib/elevate/mood";

/**
 * The Elevate phoenix, after the Phoenix Ascent convention
 * (components/phoenix-ascent/sprites.ts on that branch): each id reserves a
 * fixed box. Setting `src` (a PNG in public/elevate/phoenix/) swaps the
 * labelled placeholder for art without moving anything. Rive comes later.
 */
export type SpriteDef = { w: number; h: number; anchor: [number, number]; src?: string };
export const SIZES = { card: 128, email: 96, chip: 32 } as const;
export type SpriteSize = keyof typeof SIZES;

const square = (size: number): SpriteDef => ({ w: size, h: size, anchor: [size / 2, size / 2] });

export const SPRITES = Object.fromEntries(
  MOODS.flatMap((m) => (Object.keys(SIZES) as SpriteSize[]).map((s) => [`phoenix-${m}-${s}`, square(SIZES[s])])),
) as Record<`phoenix-${Mood}-${SpriteSize}`, SpriteDef>;

export type SpriteId = keyof typeof SPRITES;
export const spriteId = (mood: Mood, size: SpriteSize): SpriteId => `phoenix-${mood}-${size}`;
