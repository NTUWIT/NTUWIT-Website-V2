import * as THREE from "three";

/**
 * All flower geometry is built once, on the CPU, as *parameters* rather than
 * final positions. The vertex shaders turn those parameters into the petal
 * surface every frame, which is what lets one draw call handle the
 * crystallise-in, the bloom, the breathing and the shockwave displacement.
 */

// Shift everything down so the flower's visual centre sits at the origin.
export const CENTER_Y = -0.22;

// Deterministic RNG so the flower looks the same on every load.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Ring = {
  count: number;
  length: number;
  width: number;
  openAngle: number;
  closedAngle: number;
  baseRadius: number;
  baseY: number;
  curlOpen: number;
  curlClosed: number;
  delay: number; // bloom delay (outer petals open first)
};

/** A crystal form: the RINGS table plus the few knobs the class forms turn. */
export type Form = {
  rings: Ring[];
  nu?: number; // facets across a petal
  nv?: number; // facets along a petal
  lenJitter?: number;
  angJitter?: number;
  /** Repeat the rings as this many small blooms in a circle (still one buffer). */
  clusters?: number;
};

// Fibonacci petal counts, inner → outer. Unchanged from grain: the Builder form.
export const RINGS: Ring[] = [
  { count: 5, length: 0.52, width: 0.3, openAngle: 0.38, closedAngle: 0.1, baseRadius: 0.05, baseY: 0.05, curlOpen: 0.25, curlClosed: -0.55, delay: 0.32 },
  { count: 8, length: 0.72, width: 0.36, openAngle: 0.68, closedAngle: 0.16, baseRadius: 0.08, baseY: 0.02, curlOpen: 0.35, curlClosed: -0.75, delay: 0.22 },
  { count: 13, length: 0.92, width: 0.4, openAngle: 0.98, closedAngle: 0.24, baseRadius: 0.1, baseY: -0.01, curlOpen: 0.4, curlClosed: -0.85, delay: 0.11 },
  { count: 13, length: 1.02, width: 0.38, openAngle: 1.26, closedAngle: 0.33, baseRadius: 0.12, baseY: -0.04, curlOpen: 0.42, curlClosed: -0.8, delay: 0.0 },
];

export function buildPetalGeometry(form: Form = { rings: RINGS }, seedValue = 7): THREE.BufferGeometry {
  const NU = form.nu ?? 8;
  const NV = form.nv ?? 14;
  const lenJitter = form.lenJitter ?? 0.14;
  const angJitter = form.angJitter ?? 0.12;
  const clusters = form.clusters ?? 1;
  // One small bloom per cluster, placed in a circle; a single bloom sits at the origin.
  const offsets = Array.from({ length: clusters }, (_, k) =>
    clusters === 1 ? [0, 0, 0] : [Math.sin((k / clusters) * Math.PI * 2) * 0.62, 0, Math.cos((k / clusters) * Math.PI * 2) * 0.62],
  );
  const RINGS = offsets.flatMap((o) => form.rings.map((r) => ({ ...r, offset: o })));

  const rand = mulberry32(seedValue);
  const golden = Math.PI * (3 - Math.sqrt(5));

  const totalPetals = RINGS.reduce((s, r) => s + r.count, 0);
  const trisPerPetal = NU * NV * 2;
  const vCount = totalPetals * trisPerPetal * 3;

  const position = new Float32Array(vCount * 3); // unused by shader, needed for bounds
  const aParam = new Float32Array(vCount * 2);
  const aCParam = new Float32Array(vCount * 2);
  const aPetal = new Float32Array(vCount * 4);
  const aShape = new Float32Array(vCount * 4);
  const aShape2 = new Float32Array(vCount * 4);
  const aShard = new Float32Array(vCount * 3);
  const aOffset = new Float32Array(vCount * 3);

  let vi = 0;

  RINGS.forEach((ring, index) => {
    const ri = index % form.rings.length;
    const ringOffset = index * golden;
    for (let p = 0; p < ring.count; p++) {
      const phi = (p / ring.count) * Math.PI * 2 + ringOffset + (rand() - 0.5) * 0.08;
      const seed = rand();
      const lenJ = 1 + (rand() - 0.5) * lenJitter;
      const angJ = (rand() - 0.5) * angJitter;

      // Jittered parameter grid → irregular, crystalline facets.
      const grid: [number, number][] = [];
      for (let j = 0; j <= NV; j++) {
        for (let i = 0; i <= NU; i++) {
          let u = (i / NU) * 2 - 1;
          let v = j / NV;
          if (i > 0 && i < NU) u += (rand() - 0.5) * (2 / NU) * 0.55;
          if (j > 0 && j < NV) v += (rand() - 0.5) * (1 / NV) * 0.55;
          grid.push([u, v]);
        }
      }
      const g = (i: number, j: number) => grid[j * (NU + 1) + i]!;

      const pushTri = (a: [number, number], b: [number, number], c: [number, number]) => {
        const cu = (a[0] + b[0] + c[0]) / 3;
        const cv = (a[1] + b[1] + c[1]) / 3;
        const s0 = rand(), s1 = rand(), s2 = rand();
        for (const q of [a, b, c]) {
          aParam[vi * 2] = q[0];
          aParam[vi * 2 + 1] = q[1];
          aCParam[vi * 2] = cu;
          aCParam[vi * 2 + 1] = cv;
          aPetal.set([phi, ri, seed, ring.delay], vi * 4);
          aShape.set(
            [ring.length * lenJ, ring.width, ring.openAngle + angJ, ring.closedAngle + angJ * 0.5],
            vi * 4,
          );
          aShape2.set([ring.baseRadius, ring.baseY + CENTER_Y, ring.curlOpen, ring.curlClosed], vi * 4);
          aShard.set([s0, s1, s2], vi * 3);
          aOffset.set(ring.offset, vi * 3);
          // Rough position so the bounding sphere is sane.
          position[vi * 3] = Math.sin(phi) * q[1] * 0.9 + ring.offset[0]!;
          position[vi * 3 + 1] = CENTER_Y + q[1] * 0.6;
          position[vi * 3 + 2] = Math.cos(phi) * q[1] * 0.9 + ring.offset[2]!;
          vi++;
        }
      };

      for (let j = 0; j < NV; j++) {
        for (let i = 0; i < NU; i++) {
          const a = g(i, j), b = g(i + 1, j), c = g(i + 1, j + 1), d = g(i, j + 1);
          // Random diagonal direction breaks up the grid pattern.
          if (rand() > 0.5) {
            pushTri(a, b, c);
            pushTri(a, c, d);
          } else {
            pushTri(a, b, d);
            pushTri(b, c, d);
          }
        }
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geo.setAttribute("aParam", new THREE.BufferAttribute(aParam, 2));
  geo.setAttribute("aCParam", new THREE.BufferAttribute(aCParam, 2));
  geo.setAttribute("aPetal", new THREE.BufferAttribute(aPetal, 4));
  geo.setAttribute("aShape", new THREE.BufferAttribute(aShape, 4));
  geo.setAttribute("aShape2", new THREE.BufferAttribute(aShape2, 4));
  geo.setAttribute("aShard", new THREE.BufferAttribute(aShard, 3));
  geo.setAttribute("aOffset", new THREE.BufferAttribute(aOffset, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.2);
  return geo;
}

/**
 * The heart of the flower: a cluster of hexagonal crystal prisms that "grow"
 * outward from the centre, rendered as a single InstancedMesh.
 */
export function buildCoreCrystals(count = 72) {
  const rand = mulberry32(21);

  // Hexagonal prism with a pointed termination, height 0..1, radius 1.
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1, 0),
    new THREE.Vector2(1, 0.7),
    new THREE.Vector2(0, 1),
  ];
  const geo = new THREE.LatheGeometry(profile, 6).toNonIndexed();
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");

  const grow = new Float32Array(count * 2);
  const matrices: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    // Upward-biased cone, wider for the outer crystals.
    const t = i / count;
    const cone = 0.15 + Math.pow(rand(), 0.8) * 1.05;
    const az = rand() * Math.PI * 2;
    dir.set(Math.sin(cone) * Math.cos(az), Math.cos(cone), Math.sin(cone) * Math.sin(az)).normalize();
    q.setFromUnitVectors(up, dir);

    const br = rand() * 0.07;
    pos.set(Math.cos(az) * br, CENTER_Y + 0.04 + rand() * 0.03, Math.sin(az) * br);

    const len = (0.14 + rand() * 0.24) * (1.15 - cone * 0.45);
    const r = 0.018 + rand() * 0.028;
    scl.set(r, len, r);

    const m = new THREE.Matrix4().compose(pos, q, scl);
    matrices.push(m);

    grow[i * 2] = cone * 0.18 + rand() * 0.12 + t * 0.0; // centre crystals first
    grow[i * 2 + 1] = rand();
  }

  geo.setAttribute("aGrow", new THREE.InstancedBufferAttribute(grow, 2));
  return { geo, matrices };
}

/** Floating ice dust, one Points draw call. */
export function buildDust(count = 420) {
  const rand = mulberry32(99);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 2.2 + Math.pow(rand(), 0.6) * 6;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(rand() * 2 - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 1.5;
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  return geo;
}
