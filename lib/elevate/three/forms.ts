import type { ClassId } from "@/lib/elevate/classes";

import { RINGS, type Form, type Ring } from "./flowerGeometry";

/** One form per class. Shape only: every form shares one palette. */

const ring = (r: Partial<Ring>, base: Ring = RINGS[RINGS.length - 1]!): Ring => ({ ...base, ...r });

export const FORMS: Record<ClassId, Form> = {
  // Flat radial compass: everything opens nearly flat, plus a fifth ring of 21.
  visualiser: {
    rings: [...RINGS.map((r) => ({ ...r, openAngle: 1.5, curlOpen: 0.02 })), ring({ count: 21, length: 1.08, openAngle: 1.52, curlOpen: 0.0, baseRadius: 0.14, delay: 0 })],
  },
  // Concentric ripples: equal lengths, stepped bases, evenly spaced delays.
  watcher: {
    rings: RINGS.map((r, i) => ({ ...r, length: 0.8, baseRadius: 0.05 + i * 0.12, delay: (RINGS.length - 1 - i) * 0.1 })),
  },
  // Tall quill: narrow, upright, long.
  scribe: {
    rings: RINGS.map((r, i) => ({ ...r, width: r.width / 2, openAngle: 0.2 + i * 0.13, length: r.length * 1.35 })),
  },
  // Symmetrical lotus: the grain flower as it was.
  builder: { rings: RINGS },
  // Uneven shard burst.
  tinkerer: {
    rings: RINGS.map((r, i) => ({ ...r, count: [4, 7, 9, 15][i]! })),
    lenJitter: 0.5,
    angJitter: 0.5,
  },
  // Faceted bud that unlocks: big flat planes, rings open in a keyed order.
  puzzler: {
    rings: RINGS.map((r, i) => ({ ...r, delay: [0.0, 0.3, 0.1, 0.2][i]! })),
    nu: 4,
    nv: 6,
  },
  // Seven small blooms from a two-ring table, one draw call.
  collaborator: {
    rings: RINGS.slice(1, 3).map((r) => ({ ...r, length: r.length * 0.45, width: r.width * 0.55, baseRadius: r.baseRadius * 0.5 })),
    clusters: 7,
  },
};
