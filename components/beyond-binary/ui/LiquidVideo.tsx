"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/beyond-binary/cn";

/**
 * Video with an interactive water surface on top (WebGL2).
 *
 * Technique, after crz.studio's hero: a wave-equation height field runs on the
 * GPU at reduced resolution. The cursor pushes the surface down along the
 * segment it travelled each frame, so fast strokes leave continuous wakes. A
 * slow noise warp keeps the surface alive when nobody is touching it. The
 * render pass bends the video by the surface slope, adds a very small colour
 * split, darkens wherever the liquid moves (dark but translucent, so white type
 * stays readable) and lays a soft sheen on the ripple edges.
 *
 * Falls back to the plain <video> if WebGL2 or float render targets are missing,
 * and skips the effect for prefers-reduced-motion.
 */

type Props = {
  src: string;
  poster?: string;
  className?: string;
  label?: string;
  /** 0-1: how much the film is dimmed behind the water */
  darkness?: number;
  /** 0 = sharp film, 2.5 = soft, 3-4 = only colour shapes */
  blur?: number;
  /** how strongly the water bends the film (0.02 gentle, 0.1 melted) */
  bend?: number;
  /** film colour: 0 = black and white, 1 = natural, 1.25 = richer pink */
  saturation?: number;
  /** strength of the self-moving satin folds (0 = off, 1 = default) */
  satin?: number;
  /** strength of the cursor wake (1 = default) */
  wake?: number;
};

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Wave equation step + pointer push. State: r = height now, g = height last step.
const SIM = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform vec2 uA;
uniform vec2 uB;
uniform float uForce;
uniform float uRadius;
uniform float uAspect;
uniform float uDamping;

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * t);
}

void main() {
  vec4 s = texture(uState, vUv);
  float n = texture(uState, vUv + vec2(uTexel.x, 0.0)).r
          + texture(uState, vUv - vec2(uTexel.x, 0.0)).r
          + texture(uState, vUv + vec2(0.0, uTexel.y)).r
          + texture(uState, vUv - vec2(0.0, uTexel.y)).r;
  float next = (n * 0.5 - s.g) * uDamping;

  vec2 asp = vec2(uAspect, 1.0);
  float d = segDist(vUv * asp, uA * asp, uB * asp);
  next -= uForce * (1.0 - smoothstep(0.0, uRadius, d));

  outColor = vec4(clamp(next, -2.0, 2.0), s.r, 0.0, 1.0);
}`;

// Ambient satin surface: a slow, domain-warped noise height field, rendered at
// sim resolution so the per-pixel pass stays cheap.
const AMB = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uTime;
uniform float uAspect;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = r * p * 2.02 + 3.1; a *= 0.45; }
  return v;
}

float height(vec2 p, float t) {
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.06)), fbm(p + vec2(5.2, 1.3) - vec2(t * 0.05, 0.0)));
  vec2 r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2) + t * 0.035), fbm(p + 2.2 * q + vec2(8.3, 2.8) - t * 0.03));
  return fbm(p + 1.8 * r);
}

void main() {
  float sc = 0.75;
  vec2 p = vUv * vec2(uAspect, 1.0) * sc;
  float e = 0.01;
  float h = height(p, uTime);
  // gradient in uv units, taken here so it interpolates smoothly when sampled
  float gx = (height(p + vec2(e, 0.0), uTime) - h) / e * sc;
  float gy = (height(p + vec2(0.0, e), uTime) - h) / e * sc;
  outColor = vec4(h, gx, gy, 1.0);
}`;

const RENDER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVideo;
uniform sampler2D uRipple;
uniform sampler2D uAmb;
uniform vec2 uRes;
uniform vec2 uVideoSize;
uniform vec2 uSimTexel;
uniform float uDark;
uniform float uHasVideo;
uniform float uBlur;
uniform float uBend;
uniform float uSat;
uniform float uSatin;

vec2 coverUv(vec2 uv) {
  float ca = uRes.x / uRes.y;
  float va = uVideoSize.x / max(uVideoSize.y, 1.0);
  vec2 s = ca > va ? vec2(1.0, va / ca) : vec2(ca / va, 1.0);
  return (uv - 0.5) * s + 0.5;
}

vec3 blurred(vec2 uv) {
  // a mip level plus a ring of taps whose spread follows the level, so any
  // blur amount stays smooth (no doubled edges at low values)
  if (uBlur < 0.05) return texture(uVideo, uv).rgb;
  vec2 o = vec2(exp2(uBlur) / uVideoSize.x, 0.0) * 0.9;
  vec3 c = textureLod(uVideo, uv, uBlur).rgb * 0.36;
  c += textureLod(uVideo, uv + o.xy, uBlur).rgb * 0.16;
  c += textureLod(uVideo, uv - o.xy, uBlur).rgb * 0.16;
  c += textureLod(uVideo, uv + o.yx * (uVideoSize.x / uVideoSize.y), uBlur).rgb * 0.16;
  c += textureLod(uVideo, uv - o.yx * (uVideoSize.x / uVideoSize.y), uBlur).rgb * 0.16;
  return c;
}

// slope of the cursor ripples at a point (central differences, 1.5 texels wide)
vec2 rippleAt(vec2 p) {
  vec2 rt = uSimTexel * 1.5;
  return 0.5 * vec2(
    texture(uRipple, p - vec2(rt.x, 0.0)).r - texture(uRipple, p + vec2(rt.x, 0.0)).r,
    texture(uRipple, p - vec2(0.0, rt.y)).r - texture(uRipple, p + vec2(0.0, rt.y)).r
  );
}

void main() {
  // cursor ripples
  vec2 ripple = rippleAt(vUv);

  // satin surface slope (central differences, a couple of texels wide)
  vec2 satin = texture(uAmb, vUv).gb;

  vec2 slope = satin * 0.27 * uSatin + ripple * 3.0;
  vec3 n = normalize(vec3(-slope, 1.0));

  // the film sits behind the water: bent, blurred, darkened
  vec2 uv = coverUv(vUv) + slope * uBend;
  // a light colour split that opens up where the cursor disturbs the water
  vec2 split = slope * 0.004 + ripple * 0.018;
  vec3 bg = vec3(
    blurred(uv + split).r,
    blurred(uv).g,
    blurred(uv - split).b
  );
  bg = mix(vec3(0.03, 0.04, 0.12), bg, uHasVideo);
  float lum = dot(bg, vec3(0.299, 0.587, 0.114));
  bg = mix(vec3(lum), bg, uSat);

  // satin lighting: broad folds catch a soft key light from the top left
  vec3 L = normalize(vec3(-0.45, 0.65, 0.62));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float diff = dot(n, L) - L.z;                 // 0 on flat water
  float spec = pow(max(dot(n, H), 0.0), 9.0);
  float flatSpec = pow(H.z, 9.0);
  float fold = max(spec - flatSpec, 0.0);
  float rim = pow(1.0 - n.z, 1.6);

  vec3 col = bg * (1.0 - uDark);                 // base dim
  col *= clamp(0.7 + diff * 1.2, 0.2, 1.3);    // folds turning away go dark
  vec3 sheenTint = mix(vec3(0.82, 0.8, 0.86), bg * 1.6 + 0.2, 0.3);
  col += sheenTint * smoothstep(0.03, 0.6, fold) * 0.7 + sheenTint * rim * 0.18;
  float rip = clamp(length(ripple) * 12.0, 0.0, 1.0);
  col *= 1.0 - 0.25 * rip;

  // golden sunlight glinting off the cursor ripples, from the upper right.
  // Each channel reads the ripple a texel apart, so the glints carry a faint
  // chromatic fringe; a broad, soft lobe on top stands in for bloom.
  vec3 sun = normalize(vec3(0.5, 0.62, 0.6));
  vec3 Hs = normalize(sun + vec3(0.0, 0.0, 1.0));
  vec2 dx = vec2(uSimTexel.x * 1.2, 0.0);
  vec3 nR = normalize(vec3(-rippleAt(vUv + dx) * 9.0, 1.0));
  vec3 nG = normalize(vec3(-ripple * 9.0, 1.0));
  vec3 nB = normalize(vec3(-rippleAt(vUv - dx) * 9.0, 1.0));
  vec3 glint = vec3(
    pow(max(dot(nR, Hs), 0.0), 90.0),
    pow(max(dot(nG, Hs), 0.0), 90.0),
    pow(max(dot(nB, Hs), 0.0), 90.0)
  );
  float halo = pow(max(dot(nG, Hs), 0.0), 14.0);
  vec3 gold = vec3(1.0, 0.78, 0.42);
  col += gold * glint * 2.4 * rip;
  col += gold * halo * 0.32 * rip;

  outColor = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}
function program(gl: WebGL2RenderingContext, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(p, i)!.name;
    u[name] = gl.getUniformLocation(p, name);
  }
  // a lookup rather than a record, so an unknown name is null, never undefined
  return { p, u: (name: string) => u[name] ?? null };
}

export function LiquidVideo({
  src,
  poster,
  className,
  label,
  darkness = 0.58,
  blur = 3,
  bend = 0.06,
  saturation = 1.25,
  satin = 1,
  wake = 1,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [live, setLive] = useState(false);
  // live-tunable settings, read every frame (no WebGL restart on change)
  const opts = useRef({ darkness, blur, bend, saturation, satin, wake });
  useEffect(() => {
    opts.current = { darkness, blur, bend, saturation, satin, wake };
  }, [darkness, blur, bend, saturation, satin, wake]);

  useEffect(() => {
    video.current?.play().catch(() => {});
  }, [src]);

  useEffect(() => {
    const slot = layer.current;
    const vid = video.current;
    const host = wrap.current;
    if (!slot || !vid || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // A fresh canvas per mount. Cleanup destroys the GL context on purpose, and a
    // canvas only ever hands back its first context, so reusing one (as React's
    // Strict Mode and Fast Refresh do in development) would leave a dead surface.
    const cv = document.createElement("canvas");
    cv.className = "absolute inset-0 h-full w-full";
    cv.setAttribute("aria-hidden", "true");

    const gl = cv.getContext("webgl2", { antialias: false, premultipliedAlpha: false, alpha: false });
    if (!gl) return;
    const floatOk = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    if (!floatOk) return;

    let sim: ReturnType<typeof program>, render: ReturnType<typeof program>, amb: ReturnType<typeof program>;
    try {
      sim = program(gl, SIM);
      render = program(gl, RENDER);
      amb = program(gl, AMB);
    } catch {
      return;
    }

    // full-screen triangle pair
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const makeTex = (w: number, h: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("rt");
      return { t, fb };
    };

    const videoTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, videoTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 11, 31, 255]));

    let simW = 0,
      simH = 0;
    let targets: { t: WebGLTexture; fb: WebGLFramebuffer }[] = [];
    let ambT: { t: WebGLTexture; fb: WebGLFramebuffer } | null = null;
    let cur = 0;

    // phones and tablets: lower pixel ratio keeps the fragment pass cheap
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const resize = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.5);
      cv.width = Math.max(2, Math.round(r.width * dpr));
      cv.height = Math.max(2, Math.round(r.height * dpr));
      const w = Math.min(512, Math.max(coarse ? 160 : 128, Math.round(r.width / (coarse ? 2 : 3))));
      const h = Math.max(2, Math.round((w * r.height) / Math.max(r.width, 1)));
      if (w !== simW || h !== simH) {
        targets.forEach((x) => {
          gl.deleteTexture(x.t);
          gl.deleteFramebuffer(x.fb);
        });
        simW = w;
        simH = h;
        targets = [makeTex(w, h), makeTex(w, h)];
        if (ambT) {
          gl.deleteTexture(ambT.t);
          gl.deleteFramebuffer(ambT.fb);
        }
        ambT = makeTex(w, h);
        targets.forEach((x) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb);
          gl.clearColor(0, 0, 0, 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
        });
      }
    };
    try {
      resize();
    } catch {
      return; // half-float render targets unsupported: plain video
    }
    slot.appendChild(cv);
    const ro = new ResizeObserver(() => {
      try {
        resize();
      } catch {}
    });
    ro.observe(host);

    // pointer: segment from last position to this one, in 0-1 uv space (y up)
    const ptr = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, active: false };
    const place = (cx: number, cy: number) => {
      const r = host.getBoundingClientRect();
      const x = (cx - r.left) / r.width;
      const y = 1 - (cy - r.top) / r.height;
      if (x < -0.05 || x > 1.05 || y < -0.05 || y > 1.05) {
        ptr.active = false;
        return;
      }
      if (!ptr.active) {
        ptr.px = x;
        ptr.py = y;
      }
      ptr.x = x;
      ptr.y = y;
      ptr.active = true;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") place(e.clientX, e.clientY);
    };
    // touch: start a fresh stroke at each finger-down so lifts don't draw a
    // line across the screen; touchmove keeps firing while the page scrolls
    const onTouchStart = (e: TouchEvent) => {
      ptr.active = false;
      const t = e.touches[0];
      if (t) place(t.clientX, t.clientY);
      vid.play().catch(() => {});
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) place(t.clientX, t.clientY);
    };
    const onTouchEnd = () => (ptr.active = false);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([en]) => (visible = en?.isIntersecting ?? true), { threshold: 0 });
    io.observe(host);

    let raf = 0;
    const t0 = performance.now();
    let hasVideo = 0;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;

      // upload the current video frame
      if (vid.readyState >= 2) {
        gl.bindTexture(gl.TEXTURE_2D, videoTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid);
        gl.generateMipmap(gl.TEXTURE_2D);
        if (!hasVideo) setLive(true);
        hasVideo = 1;
      }

      // pointer force scales with how far it moved this frame
      const dx = ptr.x - ptr.px;
      const dy = ptr.y - ptr.py;
      const dist = Math.hypot(dx, dy);
      // gentle, capped push: a smooth wake rather than a splash
      const force = ptr.active ? Math.min(0.16, dist * 3.2) * opts.current.wake : 0;

      // two sim steps per frame so ripples travel at a lively speed
      gl.useProgram(sim.p);
      gl.viewport(0, 0, simW, simH);
      for (let i = 0; i < 2; i++) {
        const src = targets[cur]!;
        const dst = targets[1 - cur]!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src.t);
        gl.uniform1i(sim.u("uState"), 0);
        gl.uniform2f(sim.u("uTexel"), 1 / simW, 1 / simH);
        gl.uniform2f(sim.u("uA"), ptr.px, ptr.py);
        gl.uniform2f(sim.u("uB"), ptr.x, ptr.y);
        gl.uniform1f(sim.u("uForce"), i === 0 ? force : 0);
        gl.uniform1f(sim.u("uRadius"), coarse ? 0.03 : 0.02);
        gl.uniform1f(sim.u("uAspect"), simW / simH);
        gl.uniform1f(sim.u("uDamping"), 0.968);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        cur = 1 - cur;
      }
      ptr.px = ptr.x;
      ptr.py = ptr.y;

      // ambient satin field
      const time = (performance.now() - t0) / 1000;
      gl.useProgram(amb.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, ambT!.fb);
      gl.uniform1f(amb.u("uTime"), time);
      gl.uniform1f(amb.u("uAspect"), simW / simH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // render to screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(render.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, videoTex);
      gl.uniform1i(render.u("uVideo"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, targets[cur]!.t);
      gl.uniform1i(render.u("uRipple"), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, ambT!.t);
      gl.uniform1i(render.u("uAmb"), 2);
      gl.uniform2f(render.u("uRes"), cv.width, cv.height);
      gl.uniform2f(render.u("uVideoSize"), vid.videoWidth || 16, vid.videoHeight || 9);
      gl.uniform2f(render.u("uSimTexel"), 1 / simW, 1 / simH);
      const o = opts.current;
      gl.uniform1f(render.u("uDark"), o.darkness);
      gl.uniform1f(render.u("uHasVideo"), hasVideo);
      gl.uniform1f(render.u("uBlur"), o.blur);
      gl.uniform1f(render.u("uBend"), o.bend);
      gl.uniform1f(render.u("uSat"), o.saturation);
      gl.uniform1f(render.u("uSatin"), o.satin);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      setLive(false);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      cv.remove();
    };
  }, []);

  return (
    <div ref={wrap} className={cn("overflow-hidden bg-night", className)} data-media-slot={label ?? ""}>
      <video
        ref={video}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        crossOrigin="anonymous"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* the effect mounts its own canvas in here; this layer fades it in once the film is uploaded */}
      <div
        ref={layer}
        aria-hidden="true"
        className={cn("absolute inset-0 transition-opacity duration-500", live ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}
