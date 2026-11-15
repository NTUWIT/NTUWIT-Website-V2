/**
 * Every sprite's reserved canvas: width, height and anchor, nothing else. No
 * animation states. Setting `src` swaps a placeholder for the real PNG
 * (in public/phoenix-ascent/) without moving anything.
 */
export type SpriteDef = { w: number; h: number; anchor: [number, number]; src?: string };

const square = (size: number): SpriteDef => ({ w: size, h: size, anchor: [size / 2, size / 2] });

export const SPRITES = {
  "phoenix-idle": square(64),
  leaf: square(16),
  feather: square(16),
  ember: square(16),
  "cloud-wisp": square(32),
  "cloud-puff": square(64),
  foliage: square(32),
  rock: square(32),
  "landmark-nest": square(128),
  "landmark-shrine": square(128),
  "landmark-peak": square(128),
  "landmark-roost": square(128),
  "badge-courtyard": square(32),
  "badge-canopy": square(32),
  "badge-cloud-gardens": square(32),
  "badge-storm-peaks": square(32),
  "badge-dawn-sanctuary": square(32),
  "badge-phoenix-summit": square(32),
} satisfies Record<string, SpriteDef>;

export type SpriteId = keyof typeof SPRITES;
