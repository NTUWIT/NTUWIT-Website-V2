/**
 * Ported from ~/Downloads/grain. Changes: Elevate recolour (no blue), the
 * dot-lattice background, luminance-only grain, and `aOffset` so the
 * Collaborator form's seven blooms share one buffer.
 *
 * GLSL for the crystal flower. Everything is written against three.js
 * ShaderMaterial (WebGL2 / GLSL ES 3.0 under the hood).
 */

export const MAX_WAVES = 4;

/* ------------------------------------------------------------------ */
/* Shared: shockwave field                                             */
/* ------------------------------------------------------------------ */

const waveChunk = /* glsl */ `
uniform vec4 uWaves[${MAX_WAVES}]; // xyz = origin (object space), w = start time (<0 = off)
uniform float uTime;

const float WAVE_SPEED = 1.9;
const float WAVE_LIFE  = 1.9;

// Returns (band intensity, soft wake) for a point in object space.
vec2 waveField(vec3 p) {
  vec2 acc = vec2(0.0);
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 w = uWaves[i];
    if (w.w < 0.0) continue;
    float age = uTime - w.w;
    if (age < 0.0 || age > WAVE_LIFE) continue;
    float r = age * WAVE_SPEED;
    float d = distance(p, w.xyz);
    float fade = 1.0 - age / WAVE_LIFE;
    fade *= fade;
    float x = (d - r) * 11.0;
    acc.x += exp(-x * x) * fade;                                   // bright ring
    acc.y += smoothstep(r, r - 0.7, d) * step(0.0, r - d) * fade;  // trailing wake
  }
  return acc;
}
`;

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const commonChunk = /* glsl */ `
uniform float uCrystal; // 0..1 crystallisation progress
uniform float uBloom;   // 0..1 bloom progress

vec3 rotateAxis(vec3 p, vec3 axis, float a) {
  float c = cos(a), s = sin(a);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}
`;

/* ------------------------------------------------------------------ */
/* Petals                                                              */
/* ------------------------------------------------------------------ */

export const petalVertex = /* glsl */ `
${commonChunk}
${waveChunk}

attribute vec2 aParam;   // u across [-1,1], v along [0,1]
attribute vec2 aCParam;  // triangle centroid in parameter space
attribute vec4 aPetal;   // phi, ring, seed, bloom delay
attribute vec4 aShape;   // length, width, open angle, closed angle
attribute vec4 aShape2;  // base radius, base y, curl open, curl closed
attribute vec3 aShard;   // per-triangle randoms
attribute vec3 aOffset;  // bloom centre (Collaborator form only)

varying vec3 vViewPos;
varying vec3 vObjPos;
varying float vForm;
varying float vEdge;
varying float vAlong;
varying float vRand;
varying float vKind;
varying vec2 vWave;

// Parametric petal: an arc-length spine with linearly varying angle,
// cupped across its width, then placed around the stem.
vec3 petal(vec2 uv, float open) {
  float L = aShape.x;
  float W = aShape.y;
  float th0 = mix(aShape.w, aShape.z, open);
  float k = mix(aShape2.w, aShape2.z, open);
  k = abs(k) < 1e-3 ? 1e-3 : k;

  float s = uv.y * L;
  float th = th0 + k * s;
  float y = (sin(th) - sin(th0)) / k;
  float z = (cos(th0) - cos(th)) / k;

  float v = clamp(uv.y, 0.0, 1.0);
  float w = W * (0.16 + 0.84 * sin(3.14159265 * pow(v, 0.72))) * (1.0 - pow(v, 5.0));
  float x = uv.x * w;

  // Cup across the width, eased flatter as it opens, plus a ruffled edge.
  float cup = (0.55 - 0.25 * open) * w * uv.x * uv.x;
  cup += 0.025 * sin(v * 11.0 + aPetal.z * 20.0) * uv.x * uv.x * open;

  vec2 N = vec2(-sin(th), cos(th));
  vec2 yz = vec2(y, z) - N * cup;

  vec3 p = vec3(x, yz.x + aShape2.y, yz.y + aShape2.x);

  float phi = aPetal.x;
  float c = cos(phi), sn = sin(phi);
  return vec3(p.x * c + p.z * sn, p.y, -p.x * sn + p.z * c) + aOffset;
}

void main() {
  float ring = aPetal.y;

  // Bloom: outer rings open first, each petal with its own breathing phase.
  float o = clamp((uBloom - aPetal.w) / (1.0 - 0.32), 0.0, 1.0);
  o = o * o * (3.0 - 2.0 * o);
  o += uBloom * 0.035 * sin(uTime * 0.7 + aPetal.x * 3.0 + aPetal.z * 6.0);

  // Crystallisation front: core → tips, inner rings first, with noise.
  float f = ring * 0.09 + aCParam.y * 0.5 + aShard.x * 0.2;
  float form = clamp((uCrystal * 1.3 - f) / 0.3, 0.0, 1.0);
  float fs = form * form * (3.0 - 2.0 * form);

  vec3 pv = petal(aParam, o);
  vec3 pc = petal(aCParam, o);

  // Each facet is a shard: scaled, spun and flown in about its centroid.
  vec3 axis = normalize(aShard * 2.0 - 1.0 + vec3(1e-3));
  float inv = 1.0 - fs;
  vec3 local = rotateAxis((pv - pc) * fs, axis, inv * 2.6);
  vec3 outward = normalize(pc + vec3(0.0, 0.25, 0.0));
  vec3 pos = pc + local
           + outward * inv * inv * 0.9
           + (aShard - 0.5) * inv * 0.6;

  // Shockwave: push facets away from the wave origin as the ring passes.
  vec2 wv = waveField(pc);
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (uWaves[i].w < 0.0) continue;
    vec3 d = pc - uWaves[i].xyz;
    pos += normalize(d + vec3(1e-4)) * wv.x * 0.012;
  }
  pos += outward * wv.x * 0.03;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = mv.xyz;
  vObjPos = pos;
  vForm = form;
  vEdge = abs(aParam.x);
  vAlong = aParam.y;
  vRand = aShard.y;
  vKind = 0.0;
  vWave = wv;
  gl_Position = projectionMatrix * mv;
}
`;

/* ------------------------------------------------------------------ */
/* Core crystals (instanced)                                           */
/* ------------------------------------------------------------------ */

export const crystalVertex = /* glsl */ `
${commonChunk}
${waveChunk}

attribute vec2 aGrow; // delay, random

varying vec3 vViewPos;
varying vec3 vObjPos;
varying float vForm;
varying float vEdge;
varying float vAlong;
varying float vRand;
varying float vKind;
varying vec2 vWave;

void main() {
  float g = clamp((uCrystal * 1.35 - aGrow.x) / 0.4, 0.0, 1.0);
  float gs = g * g * (3.0 - 2.0 * g);

  vec3 p = position;
  p.y *= gs * mix(0.75, 1.0, uBloom);
  p.xz *= mix(0.25, 1.0, gs);

  vec4 obj = instanceMatrix * vec4(p, 1.0);
  vec2 wv = waveField(obj.xyz);
  obj.xyz *= 1.0 + wv.x * 0.05;

  vec4 mv = modelViewMatrix * obj;
  vViewPos = mv.xyz;
  vObjPos = obj.xyz;
  vForm = g;
  vEdge = 0.0;
  vAlong = position.y;
  vRand = aGrow.y;
  vKind = 1.0;
  vWave = wv;
  gl_Position = projectionMatrix * mv;
}
`;

/* ------------------------------------------------------------------ */
/* Shared crystal shading                                              */
/* ------------------------------------------------------------------ */

export const crystalFragment = /* glsl */ `
uniform float uTime;
uniform float uBloom;
uniform float uHover;

varying vec3 vViewPos;
varying vec3 vObjPos;
varying float vForm;
varying float vEdge;
varying float vAlong;
varying float vRand;
varying float vKind;
varying vec2 vWave;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

void main() {
  // Flat facet normal from screen-space derivatives: free faceting, and it
  // follows the shader-deformed surface exactly.
  vec3 V = normalize(-vViewPos);
  vec3 cN = cross(dFdx(vViewPos), dFdy(vViewPos));
  float lN = length(cN);
  vec3 N = lN > 1e-10 ? cN / lN : V; // guard degenerate (still-forming) shards
  if (dot(N, V) < 0.0) N = -N;

  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.0);
  vec3 R = reflect(-V, N);

  vec3 L1 = normalize(vec3(0.45, 0.85, 0.55));
  vec3 L2 = normalize(vec3(-0.8, -0.15, 0.45));

  float facetId = hash13(floor(N * 18.0) + vRand * 7.0);

  // ---- base colour -------------------------------------------------
  vec3 deep  = vec3(0.02, 0.02, 0.025);
  vec3 ice   = vec3(0.80, 0.80, 0.84);
  vec3 lilac = vec3(1.0, 0.78, 0.86);
  vec3 orchid = vec3(0.80, 0.52, 0.73);
  vec3 base;
  if (vKind < 0.5) {
    base = mix(deep, ice, smoothstep(0.0, 1.0, vAlong));
    base = mix(base, lilac, pow(1.0 - vAlong, 3.0) * 0.55);
  } else {
    base = mix(vec3(0.55, 0.16, 0.30), lilac, vAlong); // rose → light pink ember
  }
  base *= 0.85 + 0.3 * facetId; // per-facet value shift

  // ---- lighting ----------------------------------------------------
  float d1 = max(dot(N, L1) * 0.6 + 0.4, 0.0);
  float d2 = max(dot(N, L2), 0.0) * 0.35;
  float back = pow(max(dot(V, -L1), 0.0), 2.0) * (1.0 - ndv); // fake transmission

  vec3 col = base * (0.08 + d1 * 0.55) + vec3(0.5, 0.5, 0.52) * d2 * base;
  col += ice * back * 0.25;

  // Environment: dark studio with a neutral softbox overhead, a touch warm at the top.
  vec3 env = mix(vec3(0.006), vec3(0.45, 0.45, 0.46), smoothstep(-0.2, 0.9, R.y));
  env += vec3(1.3, 1.25, 1.2) * smoothstep(0.88, 0.97, R.y) * 0.6;
  col += env * (0.04 + fres * 0.75);

  // Thin-film iridescence on grazing facets.
  // Narrowed to the pink-orchid arc, at half strength.
  vec3 irid = mix(lilac, orchid, 0.5 + 0.5 * cos(6.28318 * (ndv * 1.6 + vAlong * 0.6 + facetId * 0.2)));
  col += irid * fres * 0.15;

  // Specular glints, only on some facets → sparkle as it rotates.
  float spec = pow(max(dot(R, L1), 0.0), 90.0);
  col += vec3(1.6) * spec * (0.3 + step(0.66, facetId) * 2.2);

  // Crystalline rim along petal edges.
  col += ice * pow(vEdge, 8.0) * 0.7 * (0.4 + fres);

  // Warm heart: core crystal tips glow, petal bases catch it.
  if (vKind > 0.5) {
    col += vec3(1.5, 0.7, 0.85) * pow(vAlong, 4.0) * (1.0 + 0.3 * sin(uTime * 2.0 + vRand * 20.0));
  } else {
    col += vec3(0.5, 0.25, 0.32) * pow(1.0 - vAlong, 3.0) * 0.3 * uBloom;
  }

  // ---- crystallisation ---------------------------------------------
  float flash = vForm * (1.0 - vForm) * 4.0;
  col = mix(vec3(0.85), col, smoothstep(0.3, 1.0, vForm));
  col += vec3(1.2) * flash * 0.9;

  // ---- shockwave light ---------------------------------------------
  col += vec3(1.5, 0.95, 1.2) * min(vWave.x, 1.5) * (1.2 + fres * 1.6);
  col += irid * vWave.x * 0.5;
  col += ice * min(vWave.y, 1.0) * 0.06;

  // Subtle lift while hovered.
  col += ice * fres * uHover * 0.15;

  col = clamp(col, 0.0, 6.0); // keep HDR finite for the bloom chain
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Ice dust                                                            */
/* ------------------------------------------------------------------ */

export const dustVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute float aSeed;
varying float vAlpha;

void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.15 + aSeed * 40.0) * 0.25;
  p.x += cos(uTime * 0.11 + aSeed * 23.0) * 0.18;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = min((1.2 + aSeed * 2.4) * uPixelRatio * (6.0 / max(-mv.z, 0.5)), 12.0);
  vAlpha = (0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 50.0), 3.0));
  gl_Position = projectionMatrix * mv;
}
`;

export const dustFragment = /* glsl */ `
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.0, length(c));
  gl_FragColor = vec4(vec3(1.0), a * vAlpha * 0.35);
}
`;

/* ------------------------------------------------------------------ */
/* Background                                                          */
/* ------------------------------------------------------------------ */

export const bgVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.99999, 1.0);
}
`;

/**
 * The DotGrid lattice in GLSL: same spacing in CSS pixels, same per-dot hash.
 * Lit by the crystal's shockwaves, projected to screen space by the scene, so
 * a wave crossing the crystal carries on outward across the dots.
 * uScreenWaves[i] = (x px, y px from top, start time, speed px/s); z < 0 = off.
 */
export const bgFragment = /* glsl */ `
uniform vec2 uRes;      // CSS pixels
uniform float uDpr;
uniform float uTime;
uniform vec4 uScreenWaves[${MAX_WAVES}];
uniform float uDepth;   // chambers travelled; each whole step zooms the lattice x2
uniform float uTravel;  // 0 at rest, 1 mid-flight

float gainOf(uint c, uint r) {
  uint k = (c * 374761393u) ^ (r * 668265263u);
  k = (k ^ (k >> 13u)) * 1274126177u;
  return 0.35 + 0.65 * float(k ^ (k >> 16u)) / 4294967295.0;
}

float band(float u) {
  if (u <= 0.6) return 1.0;
  if (u >= 2.6) return 0.0;
  float s = 1.0 - (u - 0.6) / 2.0;
  return s * s * s * (3.0 - 2.0 * s);
}

// One lattice layer seen at zoom s about the screen centre. Returns its colour.
vec3 layer(vec2 p, float s, float salt) {
  vec2 C = uRes * 0.5;
  vec2 q = C + (p - C) / s;
  float stepPx = clamp(uRes.x / 53.0, 22.0, 28.0);
  vec2 cells = ceil(uRes / stepPx) * 2.0 + 1.0;
  vec2 origin = C - floor(cells * 0.5) * stepPx;
  vec2 cr = floor((q - origin) / stepPx + 0.5);
  vec2 centre = origin + cr * stepPx;
  vec2 screenCentre = C + (centre - C) * s;

  float lit = 0.0;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 w = uScreenWaves[i];
    if (w.z < 0.0) continue;
    float age = uTime - w.z;
    float life = 3.0;
    if (age < 0.0 || age > life) continue;
    float t = age / life;
    float fade = t < 0.667 ? 1.0 : 1.0 - (t - 0.667) * 3.0;
    lit = max(lit, band(abs(distance(screenCentre, w.xy) - age * w.w) / (stepPx * s)) * fade);
  }

  // Shockwave tunnel: rings of lit dots at fixed depths, rushing past in flight.
  if (uTravel > 0.001) {
    float r0 = 0.3 * min(uRes.x, uRes.y);
    float D = uDepth * 3.0;
    float rad = distance(screenCentre, C);
    for (int k = 1; k <= 6; k++) {
      float z = floor(D) + float(k) - D;      // distance ahead of the camera
      float radius = r0 / z;
      float width = stepPx * s * 0.45;
      // Distant rings fade in, the ring passing the camera fades out.
      float ring = band(abs(rad - radius) / width) * smoothstep(6.0, 2.5, z) * smoothstep(0.12, 0.45, z);
      lit = max(lit, ring * uTravel);
    }
  }

  float g = gainOf(uint(cr.x + 4096.0), uint(cr.y + 4096.0 + salt));
  float b = min(1.0, 0.03 + 0.04 * uTravel + g * lit);
  float halfSize = (2.0 + 2.0 * (b - 0.03) / 0.97) / 2.0;
  vec2 d = abs(q - centre);
  float inside = step(max(d.x, d.y), halfSize);
  vec3 tint = mix(vec3(1.0), vec3(1.0, 0.78, 0.86), lit * 0.6);
  return tint * b * inside;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  // Infinite zoom: the near layer swells and fades as the next, finer one takes its place.
  float f = fract(uDepth);
  float s = exp2(f);
  float salt = floor(uDepth) * 97.0;
  vec3 c = layer(p, s, salt) * (1.0 - f) + layer(p, s * 0.5, salt + 97.0) * f;
  gl_FragColor = vec4(c, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Film grain + vignette (runs after tone mapping, in display space)  */
/* ------------------------------------------------------------------ */

export const GrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: [1, 1] as [number, number] },
    uAmount: { value: 0.075 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uAmount;
    varying vec2 vUv;

    // pcg3d — stable integer hash, no sin() banding at high resolutions.
    vec3 pcg3d(uvec3 v) {
      v = v * 1664525u + 1013904223u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      v ^= v >> 16u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      return vec3(v) * (1.0 / 4294967295.0);
    }

    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      uvec2 px = uvec2(vUv * uRes);
      uint frame = uint(uTime * 24.0); // film-rate grain
      vec3 h = pcg3d(uvec3(px, frame));
      float n = (h.x + h.y) - 1.0;      // triangular distribution

      float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      float amt = uAmount * mix(1.25, 0.45, smoothstep(0.0, 0.9, lum));
      c.rgb += n * amt;

      vec2 d = vUv - 0.5;
      d.x *= uRes.x / uRes.y;
      c.rgb *= 1.0 - smoothstep(0.45, 1.15, length(d)) * 0.6;

      gl_FragColor = c;
    }
  `,
};
