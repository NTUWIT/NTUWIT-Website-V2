"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";

import { altitudeFor, realmFor, REALMS, TIERS, type Realm, type TierId } from "@/lib/phoenix-ascent/scoring";

import { Sprite } from "./Sprite";
import type { SpriteId } from "./sprites";

/**
 * The climb. The phoenix holds a fixed screen anchor; the world moves down
 * past it. Camera travel is C(A) = A/1000 × 3H, so a 1,000 m answer sweeps
 * the near layer 3 scene heights and a 100 m answer 0.3H. A world object at
 * altitude h on depth layer k sits at anchorY + k·(C(A) − C(h)).
 *
 * One rAF loop writes transforms straight to the DOM. React only re-renders
 * when the scene resizes or a layer crosses into a new chunk.
 */

const TRAVEL = 3; // scene heights per 1,000 m
const ANCHOR_X = 0.22;
const ANCHOR_Y = 0.55;

const LAYERS = [
  { name: "far", k: 0.2, perChunk: 1 },
  { name: "mid", k: 0.55, perChunk: 2 },
  { name: "near", k: 1, perChunk: 3 },
] as const;
type LayerName = (typeof LAYERS)[number]["name"];

const SCENERY: Record<Realm["id"], Record<LayerName, SpriteId>> = {
  courtyard: { far: "cloud-puff", mid: "foliage", near: "rock" },
  canopy: { far: "cloud-puff", mid: "foliage", near: "foliage" },
  "cloud-gardens": { far: "landmark-shrine", mid: "cloud-puff", near: "cloud-wisp" },
  "storm-peaks": { far: "landmark-peak", mid: "cloud-puff", near: "rock" },
  "dawn-sanctuary": { far: "landmark-shrine", mid: "cloud-puff", near: "cloud-wisp" },
  "phoenix-summit": { far: "cloud-puff", mid: "cloud-puff", near: "cloud-wisp" },
};

// Top and bottom sky colours at each realm's threshold; blended over ±100 m.
const SKY: [number, number, number][][] = [
  [[255, 244, 238], [246, 201, 184]],
  [[238, 247, 236], [191, 224, 196]],
  [[230, 241, 253], [169, 203, 242]],
  [[230, 225, 250], [157, 147, 214]],
  [[255, 241, 217], [246, 178, 107]],
  [[255, 248, 222], [245, 205, 91]],
];

export const TIER_COLORS: Record<TierId, string> = {
  treetop: "#7ed98a",
  soaring: "#7cc7ff",
  "cloud-nine": "#c6b4ff",
  stratosphere: "#ffd36e",
  phoenix: "#ff6b4a",
};

// Signposts in the world, by altitude.
const NOTES: { m: number; side: "left" | "right"; text: string }[] = [
  { m: 150, side: "right", text: "── the ember nest glows below" },
  { m: 600, side: "left", text: "leaves thin out ──" },
  { m: 1000, side: "right", text: "THE CANOPY ──" },
  { m: 1800, side: "left", text: "── the air grows cool" },
  { m: 2500, side: "right", text: "── THE CLOUD GARDENS" },
  { m: 3200, side: "left", text: "feathers ride the updraft ──" },
  { m: 4000, side: "right", text: "THE STORM PEAKS ──" },
  { m: 4800, side: "left", text: "── thunder rolls beneath" },
  { m: 5500, side: "right", text: "── THE DAWN SANCTUARY" },
  { m: 6300, side: "left", text: "first light ──" },
  { m: 7000, side: "right", text: "THE PHOENIX SUMMIT · a perfect ascent ends here ──" },
];

/* ---------- deterministic placement ---------- */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Placed = { key: string; offset: number; x: number; sprite: SpriteId; scale: 1 | 2; bob: { s: number; delay: number } };

/** Objects in one chunk of one layer. `offset` is in scene heights along the layer. */
function chunkObjects(seed: string, layer: (typeof LAYERS)[number], chunk: number): Placed[] {
  if (chunk < 0) return [];
  const rand = mulberry32(hash(`${seed}:${layer.name}:${chunk}`));
  const out: Placed[] = [];
  for (let i = 0; i < layer.perChunk; i++) {
    const offset = chunk + (i + rand()) / layer.perChunk;
    const altitude = (offset / (layer.k * TRAVEL)) * 1000;
    out.push({
      key: `${layer.name}-${chunk}-${i}`,
      offset,
      x: 5 + rand() * 90,
      sprite: SCENERY[realmFor(altitude).id][layer.name],
      scale: layer.name === "near" ? 2 : 1,
      bob: { s: 3 + rand() * 4, delay: -rand() * 7 },
    });
  }
  if (layer.name === "near") {
    const roost = (7000 / 1000) * TRAVEL;
    const still = { s: 0, delay: 0 };
    if (chunk === 0) out.push({ key: "nest", offset: 0, x: ANCHOR_X * 100, sprite: "landmark-nest", scale: 1, bob: still });
    if (chunk === Math.floor(roost)) out.push({ key: "roost", offset: roost, x: ANCHOR_X * 100, sprite: "landmark-roost", scale: 1, bob: still });
  }
  return out;
}

const chunkOf = (k: number, altitude: number) => Math.floor((k * TRAVEL * altitude) / 1000);

/* ---------- sky ---------- */

function skyAt(altitude: number): string {
  let [top, bottom] = SKY[0]!;
  REALMS.forEach((realm, i) => {
    if (i === 0) return;
    const t = Math.min(1, Math.max(0, (altitude - (realm.from - 100)) / 200));
    const [nt, nb] = SKY[i]!;
    top = top!.map((c, j) => c + (nt![j]! - c) * t) as [number, number, number];
    bottom = bottom!.map((c, j) => c + (nb![j]! - c) * t) as [number, number, number];
  });
  const rgb = (c: number[]) => `rgb(${c.map(Math.round).join(" ")})`;
  return `linear-gradient(to bottom, ${rgb(top!)}, ${rgb(bottom!)})`;
}

/* ---------- particles ---------- */

type Kind = "leaf" | "feather" | "ember" | "cloud-wisp";
const KINDS_BY_REALM: Record<Realm["id"], Kind[]> = {
  courtyard: ["leaf"],
  canopy: ["leaf"],
  "cloud-gardens": ["feather", "cloud-wisp"],
  "storm-peaks": ["feather", "cloud-wisp"],
  "dawn-sanctuary": ["ember", "feather"],
  "phoenix-summit": ["ember", "feather"],
};
const DRIFT: Record<Kind, { vx: number; vy: number; k: number; sway: number }> = {
  leaf: { vx: 18, vy: 22, k: 1, sway: 30 },
  feather: { vx: 22, vy: 12, k: 1, sway: 36 },
  ember: { vx: 6, vy: -20, k: 1, sway: 14 }, // drifts up locally; the camera still carries it down
  "cloud-wisp": { vx: 10, vy: 0, k: 0.55, sway: 6 },
};

type Particle = { kind: Kind; active: boolean; x: number; y: number; age: number; phase: number };

/** Small-particle and wisp caps for a scene width. */
const caps = (width: number) => (width < 640 ? { small: 20, wisps: 4 } : { small: 40, wisps: 8 });

/* ---------- component ---------- */

export function AltitudeScene({
  altitude,
  seed,
  reducedMotion,
  ambient,
  readout,
  tierBase,
  tag,
}: {
  /** The committed altitude in metres. The scene animates toward it. */
  altitude: number;
  /** Puzzle id: the same puzzle always lays out the same landmarks. */
  seed: string;
  reducedMotion: boolean;
  ambient: boolean;
  /** Gets the animated altitude as text every frame. */
  readout?: RefObject<HTMLElement | null>;
  /** Draw each tier's landing line above this altitude. */
  tierBase: number | null;
  /** Carried beside the phoenix, e.g. the answer just given. */
  tag: { label: string; color: string } | null;
}) {
  const root = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const layerEls = useRef<(HTMLDivElement | null)[]>([]);
  const ruler = useRef<HTMLDivElement>(null);
  const particleEls = useRef<(HTMLDivElement | null)[]>([]);

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [chunks, setChunks] = useState(() => LAYERS.map((l) => chunkOf(l.k, altitude)));

  // Mutable animation state, read by the loop without re-rendering.
  const anim = useRef({ display: altitude, from: altitude, to: altitude, start: 0, duration: 0 });
  const sizeRef = useRef(size);
  const motion = useRef({ reducedMotion, ambient });
  useEffect(() => {
    motion.current = { reducedMotion, ambient };
  }, [reducedMotion, ambient]);

  const { small, wisps } = caps(size.w);
  // Fixed slots per kind; at most `small` small ones and `wisps` wisps are
  // active at once. The loop mutates these in place, outside React.
  const particles = useMemo<Particle[]>(
    () => [
      ...(["leaf", "feather", "ember"] as const).flatMap((kind, k) =>
        Array.from({ length: small }, (_, i) => ({ kind, active: false, x: 0, y: 0, age: 0, phase: k * 2 + i })),
      ),
      ...Array.from({ length: wisps }, () => ({ kind: "cloud-wisp" as const, active: false, x: 0, y: 0, age: 0, phase: 0 })),
    ],
    [small, wisps],
  );
  const pool = useRef(particles);
  useEffect(() => {
    pool.current = particles;
  }, [particles]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // Sizing reads the scene box, never accumulated offsets, so a resize or the
    // mobile keyboard re-derives every position from altitude alone.
    const observer = new ResizeObserver(([entry]) => {
      const next = { w: entry!.contentRect.width, h: entry!.contentRect.height };
      sizeRef.current = next;
      setSize(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A new committed altitude starts a glide (or a jump, with reduced motion).
  useEffect(() => {
    const a = anim.current;
    if (reducedMotion) {
      Object.assign(a, { display: altitude, from: altitude, to: altitude, duration: 0 });
      return;
    }
    // Duration grows with the square root of distance: long climbs take
    // longer but fly faster. 100 m ≈ 2.3 s, 1,000 m ≈ 3.4 s.
    const distance = Math.abs(altitude - a.display);
    Object.assign(a, {
      from: a.display,
      to: altitude,
      start: performance.now(),
      duration: Math.min(4500, 1800 + 1600 * Math.sqrt(distance / 1000)),
    });
  }, [altitude, reducedMotion]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let lastCamera: number | null = null;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { w, h } = sizeRef.current;
      if (!h) return;

      const a = anim.current;
      const moving = a.duration > 0 && now - a.start < a.duration;
      if (moving) {
        const t = (now - a.start) / a.duration;
        const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        a.display = a.from + (a.to - a.from) * eased;
      } else {
        a.display = a.to;
        a.duration = 0;
      }

      const camera = (a.display / 1000) * TRAVEL * h;
      const anchorY = ANCHOR_Y * h;
      LAYERS.forEach((layer, i) => {
        const el = layerEls.current[i];
        if (el) el.style.transform = `translate3d(0, ${anchorY + layer.k * camera}px, 0)`;
      });
      if (ruler.current) ruler.current.style.transform = `translate3d(0, ${anchorY + camera}px, 0)`;
      if (sky.current) sky.current.style.background = skyAt(a.display);
      if (readout?.current) readout.current.textContent = `${Math.round(a.display).toLocaleString("en")}m`;

      const nextChunks = LAYERS.map((l) => chunkOf(l.k, a.display));
      setChunks((prev) => (prev.every((c, i) => c === nextChunks[i]) ? prev : nextChunks));

      // Particles: wind drift plus their layer's share of this frame's camera move.
      const deltaCamera = lastCamera === null ? 0 : camera - lastCamera;
      lastCamera = camera;
      const { ambient: on, reducedMotion: still } = motion.current;
      const wanted = KINDS_BY_REALM[realmFor(a.display).id];
      const cap = caps(w);
      let activeSmall = 0;
      let activeWisps = 0;
      pool.current.forEach((p, i) => {
        const el = particleEls.current[i];
        if (!el) return;
        if (p.active) {
          const d = DRIFT[p.kind];
          p.age += dt;
          p.x += (d.vx + Math.sin(p.phase + p.age * 1.7) * d.sway) * dt;
          p.y += d.vy * dt + d.k * deltaCamera;
          if (p.y > h + 40 || p.y < -80 || p.x > w + 40) p.active = false;
        }
        // Kinds from a realm left behind finish their path but never respawn.
        if (!p.active && on && !still && wanted.includes(p.kind)) {
          const isWisp = p.kind === "cloud-wisp";
          if (isWisp ? activeWisps < cap.wisps : activeSmall < cap.small) {
            if (Math.random() < dt * 5) Object.assign(p, { active: true, x: Math.random() * w, y: Math.random() * h * 0.9, age: 0 });
          }
        }
        if (p.active && p.kind === "cloud-wisp") activeWisps++;
        else if (p.active) activeSmall++;
        const fadeIn = Math.min(1, p.age / 0.8);
        const edge = Math.min(1, Math.max(0, p.y / 40), Math.max(0, (h - p.y) / 40));
        el.style.opacity = p.active && on && !still ? String(fadeIn * edge) : "0";
        el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      });
    };
    // rAF does not run in hidden tabs, so ambient work pauses with the tab.
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [readout]);

  const phoenixScale = size.w < 640 ? 1 : 2;
  const ticks = Array.from({ length: 71 }, (_, i) => i * 100);
  const top = (m: number) => -(m / 1000) * TRAVEL * size.h;

  return (
    <div ref={root} className="pa-scene" data-still={reducedMotion || !ambient || undefined} aria-hidden="true">
      <div ref={sky} className="absolute inset-0" style={{ background: skyAt(altitude) }} />

      {LAYERS.map((layer, i) => (
        <div
          key={layer.name}
          ref={(el) => {
            layerEls.current[i] = el;
          }}
          className="pa-layer"
        >
          {size.h > 0 &&
            [chunks[i]! - 1, chunks[i]!, chunks[i]! + 1].flatMap((c) =>
              chunkObjects(seed, layer, c).map((o) => (
                <div key={o.key} className="absolute" style={{ left: `${o.x}%`, top: -o.offset * size.h, transform: "translate(-50%, -50%)" }}>
                  <div className={o.bob.s ? "pa-bob" : undefined} style={{ animationDuration: `${o.bob.s}s`, animationDelay: `${o.bob.delay}s` }}>
                    <Sprite id={o.sprite} scale={o.scale} />
                  </div>
                </div>
              )),
            )}
        </div>
      ))}

      <div ref={ruler} className="pa-layer">
        {size.h > 0 &&
          ticks.map((m) => (
            <div key={m} className="pa-tick" data-major={m % 500 === 0 || undefined} style={{ top: top(m) }}>
              {m % 500 === 0 ? <span>{m.toLocaleString("en")}m</span> : null}
            </div>
          ))}
        {size.h > 0 &&
          NOTES.map((n) => (
            <p key={n.m} className="pa-note" data-side={n.side} style={{ top: top(n.m) - 8 }}>
              {n.text}
            </p>
          ))}
        {size.h > 0 && tierBase !== null
          ? TIERS.map((t) => (
              <div key={t.id} className="pa-tierline" style={{ top: top(tierBase + altitudeFor(t.points)), "--c": TIER_COLORS[t.id] } as CSSProperties}>
                <span>
                  {t.name} · {t.points}
                </span>
              </div>
            ))
          : null}
      </div>

      {particles.map((p, i) => (
        <div
          key={i}
          ref={(el) => {
            particleEls.current[i] = el;
          }}
          className="pa-particle"
          style={{ opacity: 0 }}
        >
          <Sprite id={p.kind} />
        </div>
      ))}

      <div className="absolute" style={{ left: `${ANCHOR_X * 100}%`, top: `${ANCHOR_Y * 100}%`, transform: "translate(-50%, -50%)" }}>
        <div className="pa-bob" style={{ animationDuration: "2.6s" }}>
          <Sprite id="phoenix-idle" scale={phoenixScale} />
        </div>
        {tag ? (
          <span className="pa-tag" style={{ "--c": tag.color } as CSSProperties}>
            {tag.label}
          </span>
        ) : null}
      </div>
      <span className="pa-you" style={{ top: `${ANCHOR_Y * 100}%` }}>
        YOU
      </span>
    </div>
  );
}
