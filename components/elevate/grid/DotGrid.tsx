"use client";

import { useEffect, useRef } from "react";

/**
 * The Elevate dot lattice (Canvas 2D, after HeroScene.tsx). Numbers are the
 * ones measured from UI.mp4; the ceremony's background shader repeats them.
 *
 * landing:   hero rings from `origin`, cursor glow + trail, cursor shockwaves,
 *            drawn above the content with `mix-blend-mode: screen`.
 * dashboard: no hero rings, glow at 60%, drawn behind the cards.
 */

// D11: the cool end of the cursor glow. Swap for a violet/indigo token to
// restore the video's colour drift.
const GLOW_EDGE = "--el-pink";

const REST = 0.03;
const RING_EVERY_MS = 7000;
const RING_SPEED = 0.14; // of viewport width, per second
const SHOCK_SCALE = 0.4;
const SHOCK_LIFE = 1.1;
const SHOCK_MAX = 4;
const SHOCK_SPEED_PX = 900;
const TRAIL_S = 0.6;
const IDLE_MS = 2000;
// Alpha buckets. The first is the resting level, so resting dots draw at 3%.
const ALPHAS = [0.03, 0.08, 0.16, 0.28, 0.42, 0.6, 0.8, 1];
const RING_STEPS = 6;
const GLOW_STEPS = 4;

type Wave = { x: number; y: number; born: number; speed: number; life: number; power: number; hero: boolean };
type Point = { x: number; y: number; t: number };

export function DotGrid({
  mode = "landing",
  origin,
  className = "",
}: {
  mode?: "landing" | "dashboard";
  origin?: React.RefObject<HTMLElement | null>;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const view = canvas;
    const g = ctx;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = matchMedia("(pointer: coarse)").matches;
    const heroRings = mode === "landing" && !reduced;
    const glowOn = !touch;
    const glowScale = mode === "dashboard" ? 0.6 : 1;

    // Tokens live on the .wit-elevate scope, not the root.
    const css = getComputedStyle(view);
    const rgb = (token: string) => {
      const hex = css.getPropertyValue(token).trim().replace("#", "");
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) || 255);
    };
    const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(",")})`;
    const orchid = rgb("--el-orchid");
    const pink = rgb("--el-pink");
    const edge = rgb(GLOW_EDGE);
    const white = [255, 255, 255];
    // Palette: ring ramp orchid → pink → white, then glow ramp orchid → edge.
    const colours = [
      ...Array.from({ length: RING_STEPS }, (_, i) => {
        const t = i / (RING_STEPS - 1);
        return t < 0.5 ? mix(orchid, pink, t * 2) : mix(pink, white, t * 2 - 1);
      }),
      ...Array.from({ length: GLOW_STEPS }, (_, i) => mix(orchid, edge, i / (GLOW_STEPS - 1))),
      "rgb(255,255,255)",
    ];
    const REST_COLOUR = colours.length - 1;

    let w = 0, h = 0, step = 24, cols = 0, rows = 0, n = 0;
    let px = new Float32Array(0), py = new Float32Array(0), gain = new Float32Array(0);
    let ring = new Float32Array(0), ringT = new Float32Array(0), glow = new Float32Array(0), glowT = new Float32Array(0);
    let keys = new Int16Array(0), order = new Int32Array(0);
    const counts = new Int32Array(colours.length * ALPHAS.length + 1);

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth;
      h = innerHeight;
      view.width = w * dpr;
      view.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = Math.min(28, Math.max(22, w / 53));
      cols = Math.ceil(w / step) + 1;
      rows = Math.ceil(h / step) + 1;
      n = cols * rows;
      px = new Float32Array(n); py = new Float32Array(n); gain = new Float32Array(n);
      ring = new Float32Array(n); ringT = new Float32Array(n); glow = new Float32Array(n); glowT = new Float32Array(n);
      keys = new Int16Array(n); order = new Int32Array(n);
      const ox = (w - (cols - 1) * step) / 2, oy = (h - (rows - 1) * step) / 2;
      for (let r = 0, i = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++, i++) {
          px[i] = ox + c * step;
          py[i] = oy + r * step;
          // Integer hash of (col, row): same dot, same gain, every resize.
          let k = Math.imul(c, 374761393) ^ Math.imul(r, 668265263);
          k = Math.imul(k ^ (k >>> 13), 1274126177);
          gain[i] = 0.35 + 0.65 * (((k ^ (k >>> 16)) >>> 0) / 4294967295);
        }
      }
    }

    const waves: Wave[] = [];
    const trail: Point[] = [];
    const pointer = { x: -1e4, y: -1e4, inside: false };
    const eased = { x: -1e4, y: -1e4, level: 0 };
    let lastMove = 0, lastSample = 0, lastShock = 0, lastRing = -Infinity;
    let prevMove: Point | null = null;
    let raf = 0, prev = 0, ringTimer = 0;

    function spawnHeroRing(now: number) {
      const box = origin?.current?.getBoundingClientRect();
      const x = box ? box.left + box.width / 2 : w / 2;
      const y = box ? box.top + box.height / 2 : h / 2;
      const far = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
      const speed = RING_SPEED * w;
      waves.push({ x, y, born: now, speed, life: (far + 3 * step) / speed, power: 1, hero: true });
      lastRing = now;
    }

    function scheduleRing() {
      clearTimeout(ringTimer);
      if (!heroRings || document.hidden) return;
      const wait = Math.max(0, lastRing + RING_EVERY_MS - performance.now());
      ringTimer = window.setTimeout(() => {
        // One hero ring at a time: wait for the last to leave.
        if (waves.some((v) => v.hero)) return scheduleRing();
        spawnHeroRing(performance.now());
        scheduleRing();
        start();
      }, wait);
    }

    function band(u: number) {
      // Bright core two dots wide (±0.6 of a step catches one or two lattice
      // dots), then a two-dot shoulder each side that falls away fast.
      if (u <= 0.6) return 1;
      if (u >= 2.6) return 0;
      const s = 1 - (u - 0.6) / 2;
      return s * s * s * (3 - 2 * s);
    }

    function stamp(x: number, y: number, power: number) {
      const sigma = 1.6 * step, reach = 4 * step;
      const c0 = Math.max(0, Math.floor((x - reach - px[0]!) / step)), c1 = Math.min(cols - 1, Math.ceil((x + reach - px[0]!) / step));
      const r0 = Math.max(0, Math.floor((y - reach - py[0]!) / step)), r1 = Math.min(rows - 1, Math.ceil((y + reach - py[0]!) / step));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const i = r * cols + c;
          const dx = px[i]! - x, dy = py[i]! - y;
          const v = power * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
          if (v > glow[i]!) { glow[i] = v; glowT[i] = 1 - Math.min(1, v); }
        }
      }
    }

    function frame(now: number) {
      const t = now / 1000;
      ring.fill(0); glow.fill(0);

      for (let k = waves.length - 1; k >= 0; k--) {
        const v = waves[k]!;
        const age = t - v.born / 1000;
        if (age > v.life) { waves.splice(k, 1); continue; }
        const life = age / v.life;
        const fade = (life < 2 / 3 ? 1 : 1 - (life - 2 / 3) * 3) * v.power;
        const radius = age * v.speed;
        const ramp = radius < 80 ? (radius / 80) * 0.5 : Math.min(1, 0.5 + ((radius - 80) / 120) * 0.5);
        for (let i = 0; i < n; i++) {
          const b = band(Math.abs(Math.hypot(px[i]! - v.x, py[i]! - v.y) - radius) / step) * fade;
          if (b > ring[i]!) { ring[i] = b; ringT[i] = ramp; }
        }
      }

      if (glowOn) {
        const dt = Math.min(0.05, (now - prev) / 1000);
        const follow = reduced ? 1 : 1 - Math.exp(-dt * 12);
        eased.x += (pointer.x - eased.x) * follow;
        eased.y += (pointer.y - eased.y) * follow;
        eased.level += ((pointer.inside ? 1 : 0) - eased.level) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
        if (!reduced && now - lastSample > 30 && pointer.inside) {
          trail.push({ x: eased.x, y: eased.y, t: now });
          lastSample = now;
        }
        while (trail.length && now - trail[0]!.t > TRAIL_S * 1000) trail.shift();
        for (const p of trail) stamp(p.x, p.y, 0.55 * (1 - (now - p.t) / (TRAIL_S * 1000)) * glowScale);
        if (eased.level > 0.01) stamp(eased.x, eased.y, eased.level * glowScale);
      }

      // Bucket by (colour, alpha) with a counting sort, then one batch each.
      counts.fill(0);
      const A = ALPHAS.length;
      for (let i = 0; i < n; i++) {
        const lit = gain[i]! * (ring[i]! + glow[i]!);
        const b = Math.min(1, REST + lit);
        if (b < 0.02) { keys[i] = -1; continue; }
        let a = 0;
        while (a < A - 1 && ALPHAS[a + 1]! <= b) a++;
        const colour = lit < 0.02 ? REST_COLOUR
          : glow[i]! > ring[i]! ? RING_STEPS + Math.round(glowT[i]! * (GLOW_STEPS - 1))
          : Math.round(ringT[i]! * (RING_STEPS - 1));
        keys[i] = colour * A + a;
        counts[keys[i]! + 1] = counts[keys[i]! + 1]! + 1;
      }
      for (let k = 1; k < counts.length; k++) counts[k] = counts[k]! + counts[k - 1]!;
      const cursor = counts.slice();
      for (let i = 0; i < n; i++) {
        const k = keys[i]!;
        if (k < 0) continue;
        order[cursor[k]!] = i;
        cursor[k] = cursor[k]! + 1;
      }

      g.clearRect(0, 0, w, h);
      for (let key = 0; key < counts.length - 1; key++) {
        const from = counts[key]!, to = counts[key + 1]!;
        if (from === to) continue;
        const alpha = ALPHAS[key % A]!;
        g.fillStyle = colours[Math.floor(key / A)]!;
        g.globalAlpha = alpha;
        const size = 2 + 2 * ((alpha - REST) / (1 - REST));
        const half = size / 2;
        for (let j = from; j < to; j++) {
          const i = order[j]!;
          g.fillRect(px[i]! - half, py[i]! - half, size, size);
        }
      }
      g.globalAlpha = 1;
    }

    function loop(now: number) {
      frame(now);
      prev = now;
      const idle = now - lastMove > IDLE_MS && trail.length === 0;
      if (waves.length === 0 && idle) { raf = 0; return; }
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (raf || document.hidden || reduced) return;
      prev = performance.now();
      raf = requestAnimationFrame(loop);
    }

    function onMove(e: PointerEvent) {
      if (!glowOn) return;
      const now = performance.now();
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.inside = true;
      if (prevMove && !reduced) {
        const speed = Math.hypot(e.clientX - prevMove.x, e.clientY - prevMove.y) / Math.max(1, now - prevMove.t) * 1000;
        if (speed > SHOCK_SPEED_PX && now - lastShock > 150) shock(e.clientX, e.clientY, now);
      }
      prevMove = { x: e.clientX, y: e.clientY, t: now };
      lastMove = now;
      if (reduced) frame(now); else start();
    }

    function shock(x: number, y: number, now: number) {
      if (waves.filter((v) => !v.hero).length >= SHOCK_MAX) return;
      waves.push({ x, y, born: now, speed: RING_SPEED * w * SHOCK_SCALE, life: SHOCK_LIFE, power: 0.75, hero: false });
      lastShock = now;
    }

    const onDown = (e: PointerEvent) => { if (glowOn && !reduced) { shock(e.clientX, e.clientY, performance.now()); start(); } };
    const onLeave = () => { pointer.inside = false; lastMove = performance.now(); start(); };
    const onResize = () => { resize(); frame(performance.now()); };
    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; clearTimeout(ringTimer); }
      else { scheduleRing(); start(); }
    };

    resize();
    frame(performance.now());
    if (heroRings) { spawnHeroRing(performance.now()); scheduleRing(); start(); }

    addEventListener("resize", onResize);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(ringTimer);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [mode, origin]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none fixed inset-0 h-screen w-screen ${
        mode === "landing" ? "z-40 mix-blend-screen" : "z-0"
      } ${className}`}
    />
  );
}
