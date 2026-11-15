/**
 * Tiers, points, altitude and realms. Pure and client-safe: the scene and the
 * results page use the same numbers the server scores with.
 */
export const SCORING_VERSION = "editorial-v1";

/** In increasing rarity. Points come from here, never from content files. */
export const TIERS = [
  { id: "treetop", name: "Treetop", points: 10, symbol: "🌿" },
  { id: "soaring", name: "Soaring", points: 30, symbol: "🪶" },
  { id: "cloud-nine", name: "Cloud Nine", points: 60, symbol: "☁️" },
  { id: "stratosphere", name: "Stratosphere", points: 85, symbol: "✨" },
  { id: "phoenix", name: "Phoenix", points: 100, symbol: "🔥" },
] as const;

export type TierId = (typeof TIERS)[number]["id"];
export const TIER_IDS = TIERS.map((t) => t.id) as [TierId, ...TierId[]];

export const METRES_PER_POINT = 10;
export const PROMPTS_PER_DAY = 7;
export const MAX_ALTITUDE = PROMPTS_PER_DAY * 100 * METRES_PER_POINT;

export function tier(id: TierId) {
  return TIERS.find((t) => t.id === id)!;
}

export const pointsFor = (id: TierId) => tier(id).points;
export const altitudeFor = (points: number) => points * METRES_PER_POINT;

export const REALMS = [
  { id: "courtyard", name: "Courtyard", from: 0 },
  { id: "canopy", name: "Canopy", from: 1000 },
  { id: "cloud-gardens", name: "Cloud Gardens", from: 2500 },
  { id: "storm-peaks", name: "Storm Peaks", from: 4000 },
  { id: "dawn-sanctuary", name: "Dawn Sanctuary", from: 5500 },
  { id: "phoenix-summit", name: "Phoenix Summit", from: 7000 },
] as const;

export type Realm = (typeof REALMS)[number];

export function realmFor(altitude: number): Realm {
  let found: Realm = REALMS[0];
  for (const realm of REALMS) if (altitude >= realm.from) found = realm;
  return found;
}

export const SCORING_COPY = "The nicher your valid answer, the higher you rise.";
