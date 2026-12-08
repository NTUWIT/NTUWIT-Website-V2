"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

import type { ClassId } from "@/lib/elevate/classes";
import { buildCoreCrystals, buildDust, buildPetalGeometry } from "@/lib/elevate/three/flowerGeometry";
import { FORMS } from "@/lib/elevate/three/forms";
import {
  GrainShader,
  MAX_WAVES,
  bgFragment,
  bgVertex,
  crystalFragment,
  crystalVertex,
  dustFragment,
  dustVertex,
  petalVertex,
} from "@/lib/elevate/three/shaders";

const SCALE = 0.8; // the open flower sits between the title and the answers
const HIT_RADIUS = 1.25 * SCALE; // invisible interaction sphere around the flower
const MAX_DPR = 1.75;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** What the ceremony drives. The quiz, not a clock, moves the two uniforms. */
export type CrystalApi = {
  tween(name: "crystal" | "bloom", to: number, seconds: number): void;
  /** A wave from the crystal's side nearest this screen point. */
  spawnWaveFrom(clientX: number, clientY: number, strength?: number): void;
  /** Swap the petal geometry. Call only while uCrystal is 0. */
  setForm(id: ClassId): void;
  /** Turn to face a side: -1 left, 1 right. */
  turn(dir: -1 | 1): void;
  setCloser(on: boolean): void;
  setDim(on: boolean): void;
  /** Fly forward through the lattice to the next chamber. Resolves on arrival. */
  travel(seconds: number): Promise<void>;
};

/**
 * Ported from grain's FlowerScene.tsx. Changes: the intro timeline is gone
 * (the quiz drives uCrystal/uBloom through `ref`), the background is the dot
 * lattice lit by projected waves, the petal form is swappable, pointer moves
 * are read from the window so the DOM questions can sit on top, and slow
 * frames or a WebGL failure are reported so the ceremony can fall back to 2D.
 */
export default function CrystalScene({
  ref,
  onFail,
  onSlow,
  onReady,
}: {
  ref?: React.Ref<CrystalApi>;
  onFail: () => void;
  onSlow: () => void;
  /** The scene is built and the API answers. Drive nothing before this. */
  onReady?: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CrystalApi | null>(null);
  const callbacks = useRef({ onFail, onSlow, onReady });
  useEffect(() => {
    callbacks.current = { onFail, onSlow, onReady };
  });
  useImperativeHandle(ref, () => ({
    tween: (...a) => apiRef.current?.tween(...a),
    spawnWaveFrom: (...a) => apiRef.current?.spawnWaveFrom(...a),
    setForm: (...a) => apiRef.current?.setForm(...a),
    turn: (...a) => apiRef.current?.turn(...a),
    setCloser: (...a) => apiRef.current?.setCloser(...a),
    setDim: (...a) => apiRef.current?.setDim(...a),
    travel: (...a) => apiRef.current?.travel(...a) ?? Promise.resolve(),
  }));

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    /* ---------------- renderer ---------------- */
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false, // MSAA happens in the composer target instead
        powerPreference: "high-performance",
        stencil: false,
      });
    } catch {
      callbacks.current.onFail();
      return;
    }
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.35, 7.2);
    const camTarget = new THREE.Vector3(0, 0, 0);

    /* ---------------- shared uniforms ---------------- */
    const waves = Array.from({ length: MAX_WAVES }, () => new THREE.Vector4(0, 0, 0, -1));
    const shared = {
      uTime: { value: 0 },
      uCrystal: { value: 0 },
      uBloom: { value: 0 },
      uHover: { value: 0 },
      uWaves: { value: waves },
    };

    /* ---------------- background ---------------- */
    const screenWaves = Array.from({ length: MAX_WAVES }, () => new THREE.Vector4(0, 0, -1, 0));
    const bgMat = new THREE.ShaderMaterial({
      vertexShader: bgVertex,
      fragmentShader: bgFragment,
      uniforms: {
        uRes: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: dpr },
        uTime: shared.uTime,
        uScreenWaves: { value: screenWaves },
        uDepth: { value: 0 },
        uTravel: { value: 0 },
      },
      depthWrite: false,
      depthTest: false,
    });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bg.frustumCulled = false;
    bg.renderOrder = -1;
    scene.add(bg);

    /* ---------------- flower ---------------- */
    // tilt (world-axis wobble) → spin (own-axis rotation) → meshes
    const floatGroup = new THREE.Group();
    const tiltGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    floatGroup.add(tiltGroup);
    tiltGroup.add(spinGroup);
    scene.add(floatGroup);
    tiltGroup.rotation.x = 0.72; // present the bloom slightly towards camera
    floatGroup.scale.setScalar(SCALE);

    let petalGeo = buildPetalGeometry();
    const crystalMat = new THREE.ShaderMaterial({
      vertexShader: petalVertex,
      fragmentShader: crystalFragment,
      uniforms: shared,
      side: THREE.DoubleSide,
    });
    const petals = new THREE.Mesh(petalGeo, crystalMat);
    petals.frustumCulled = false;
    spinGroup.add(petals);

    const core = buildCoreCrystals();
    const coreMat = new THREE.ShaderMaterial({
      vertexShader: crystalVertex,
      fragmentShader: crystalFragment,
      uniforms: shared,
      side: THREE.DoubleSide,
    });
    const coreMesh = new THREE.InstancedMesh(core.geo, coreMat, core.matrices.length);
    core.matrices.forEach((m, i) => coreMesh.setMatrixAt(i, m));
    coreMesh.instanceMatrix.needsUpdate = true;
    coreMesh.frustumCulled = false;
    spinGroup.add(coreMesh);

    /* ---------------- dust ---------------- */
    const dustGeo = buildDust();
    const dustMat = new THREE.ShaderMaterial({
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      uniforms: { uTime: shared.uTime, uPixelRatio: { value: dpr } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.frustumCulled = false;
    scene.add(dust);

    /* ---------------- post ---------------- */
    // HDR target; MSAA only where pixels are coarse (high-DPR screens don't need it).
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: dpr < 1.5 ? 4 : 0,
    });
    const composer = new EffectComposer(renderer, target);
    const renderPass = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.4, 0.88);
    const output = new OutputPass();
    const grain = new ShaderPass(GrainShader);
    composer.addPass(renderPass);
    composer.addPass(bloom);
    composer.addPass(output);
    composer.addPass(grain);

    /* ---------------- sizing ---------------- */
    let width = 1;
    let height = 1;
    const resize = () => {
      width = Math.max(1, mount.clientWidth);
      height = Math.max(1, mount.clientHeight);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
      camera.aspect = width / height;
      // Keep the flower framed on tall/narrow screens.
      camera.fov = camera.aspect < 0.8 ? 32 / Math.max(camera.aspect / 0.8, 0.55) : 32;
      camera.updateProjectionMatrix();
      bgMat.uniforms.uRes!.value.set(width, height);
      bgMat.uniforms.uDpr!.value = dpr;
      dustMat.uniforms.uPixelRatio!.value = dpr;
      grain.uniforms.uRes!.value = [width * dpr, height * dpr];
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    /* ---------------- interaction ---------------- */
    const ndc = new THREE.Vector2(0, 0);
    const prevNdc = new THREE.Vector2(0, 0);
    const pointerVel = new THREE.Vector2(0, 0);
    let lastMoveT = performance.now();
    let pointerInside = false;
    let hovering = false;
    let hoverAmt = 0;
    let lastWaveT = -10;
    let waveIdx = 0;

    const ray = new THREE.Ray();
    const sphere = new THREE.Sphere(new THREE.Vector3(), HIT_RADIUS);
    const hit = new THREE.Vector3();
    const tmp = new THREE.Vector3();

    // Physics state
    const tilt = new THREE.Vector2(0, 0); // x, z wobble (rad)
    const tiltVel = new THREE.Vector2(0, 0);
    let spin = 0;
    const BASE_SPIN = 0.08;
    const MAX_SPIN = 1.4; // rad/s: a nudge, never a whirl
    const MAX_TILT = 0.28; // rad: leans, never flips
    let spinVel = BASE_SPIN;
    const offset = new THREE.Vector2(0, 0);
    const offsetVel = new THREE.Vector2(0, 0);

    let clockT = 0;

    const intersect = (): boolean => {
      ray.origin.copy(camera.position);
      tmp.set(ndc.x, ndc.y, 0.5).unproject(camera);
      ray.direction.copy(tmp.sub(camera.position).normalize());
      floatGroup.getWorldPosition(sphere.center);
      return ray.intersectSphere(sphere, hit) !== null;
    };

    const project = (v: THREE.Vector3) => {
      const p = v.clone().project(camera);
      return new THREE.Vector2((p.x * 0.5 + 0.5) * width, (-p.y * 0.5 + 0.5) * height);
    };

    const spawnWave = (strength = 1) => {
      // Store the origin in the flower's own space so the wave rides with it.
      const local = spinGroup.worldToLocal(hit.clone());
      const w = waves[waveIdx]!;
      w.set(local.x, local.y, local.z, clockT - (1 - strength) * 0.15);
      // The same wave on the background lattice, in CSS pixels.
      const a = project(hit);
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const pxPerUnit = a.distanceTo(project(hit.clone().add(right)));
      screenWaves[waveIdx]!.set(a.x, a.y, clockT, 1.9 * pxPerUnit);
      waveIdx = (waveIdx + 1) % MAX_WAVES;
      lastWaveT = clockT;
    };

    const onMove = (e: PointerEvent) => {
      if (reduced) return;
      const rect = mount.getBoundingClientRect();
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveT) / 1000;
      lastMoveT = now;

      prevNdc.copy(ndc);
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      if (!pointerInside) {
        prevNdc.copy(ndc);
        pointerInside = true;
      }
      const vx = THREE.MathUtils.clamp((ndc.x - prevNdc.x) / dt, -12, 12);
      const vy = THREE.MathUtils.clamp((ndc.y - prevNdc.y) / dt, -12, 12);
      pointerVel.set(vx, vy);

      const wasHovering = hovering;
      hovering = intersect();
      // Crosshair over the crystal only.
      mount.style.cursor = hovering ? "crosshair" : "";

      lastActive = now;
      // Momentum only when brushing the flower itself; moving elsewhere leaves it be.
      if (hovering) {
        spinVel += vx * 0.12;
        tiltVel.x += -vy * 0.1;
        tiltVel.y += -vx * 0.06;
        offsetVel.x += vx * 0.03;
        offsetVel.y += vy * 0.03;
      }
      // One wave on touching the flower, then a rest: moving the mouse is not a light show.
      if (hovering && !wasHovering && clockT - lastWaveT > 1.5) spawnWave(0.7);
    };

    const onDown = (e: PointerEvent) => {
      if (e.target !== renderer.domElement) return;
      onMove(e);
      if (intersect()) {
        spawnWave();
        spinVel += (ndc.x >= 0 ? 1 : -1) * 0.8;
        tiltVel.x += 0.35;
      }
    };

    const onLeave = () => {
      pointerInside = false;
      hovering = false;
    };

    // The DOM questions sit above the canvas, so moves are read from the window.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    document.documentElement.addEventListener("pointerleave", onLeave);

    /* ---------------- ceremony controls ---------------- */
    type Tween = { from: number; to: number; start: number; dur: number };
    const tweens: Partial<Record<"crystal" | "bloom", Tween>> = {};
    const uniformOf = { crystal: shared.uCrystal, bloom: shared.uBloom };
    let closer = 0;
    let closerTarget = 0;
    let dim = 1;
    let dimTarget = 1;
    let currentForm: ClassId = "builder";
    let depth = 0;
    let journey: { from: number; to: number; start: number; dur: number } | null = null;
    let arrive: (() => void) | null = null;
    let lastActive = performance.now();

    apiRef.current = {
      tween(name, to, seconds) {
        tweens[name] = { from: uniformOf[name].value, to, start: clockT, dur: Math.max(seconds, 1e-3) };
      },
      spawnWaveFrom(clientX, clientY, strength = 1) {
        // The point on the hit sphere facing the given screen point.
        const rect = mount.getBoundingClientRect();
        const centre = new THREE.Vector3();
        floatGroup.getWorldPosition(centre);
        const c = project(centre);
        const dir = new THREE.Vector2(clientX - rect.left - c.x, -(clientY - rect.top - c.y));
        if (dir.lengthSq() < 1) dir.set(0, 1);
        dir.normalize();
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        hit.copy(centre).addScaledVector(right, dir.x * HIT_RADIUS * 0.85).addScaledVector(up, dir.y * HIT_RADIUS * 0.85);
        spawnWave(strength);
      },
      setForm(id) {
        if (id === currentForm) return;
        currentForm = id;
        const next = buildPetalGeometry(FORMS[id]);
        petals.geometry = next;
        petalGeo.dispose();
        petalGeo = next;
      },
      turn(dir) {
        spinVel += dir * 0.6;
        tiltVel.y += -dir * 0.15;
      },
      setCloser(on) {
        closerTarget = on ? 1 : 0;
      },
      setDim(on) {
        dimTarget = on ? 0.45 : 1;
      },
      travel(seconds) {
        // One chamber per question: the lattice zooms by a factor of two and three rings pass.
        journey = { from: depth, to: Math.floor(depth + 0.5) + 1, start: clockT, dur: Math.max(seconds, 0.1) };
        return new Promise((r) => { arrive = r; });
      },
    };

    /* ---------------- loop ---------------- */
    let raf = 0;
    let last = performance.now();
    let running = true;

    // Adaptive resolution: drop DPR if the GPU is struggling.
    let frameAcc = 0;
    let frameCount = 0;
    let slowWindows = 0;
    const markActive = () => { lastActive = performance.now(); };
    window.addEventListener("keydown", markActive);


    const tick = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(tick);

      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(rawDt, 1 / 30);
      clockT += dt;
      shared.uTime.value = clockT;

      // Quiz-driven timeline.
      for (const name of ["crystal", "bloom"] as const) {
        const tw = tweens[name];
        if (!tw) continue;
        const t = clamp01((clockT - tw.start) / tw.dur);
        uniformOf[name].value = tw.from + (tw.to - tw.from) * easeInOutCubic(t);
        if (t >= 1) delete tweens[name];
      }
      // The journey: depth eases forward, and the travel envelope peaks mid-flight.
      let travelAmt = 0;
      if (journey) {
        const t = clamp01((clockT - journey.start) / journey.dur);
        depth = journey.from + (journey.to - journey.from) * easeInOutCubic(t);
        travelAmt = Math.sin(Math.PI * t);
        if (t >= 1) { journey = null; arrive?.(); arrive = null; }
      }
      bgMat.uniforms.uDepth!.value = depth;
      bgMat.uniforms.uTravel!.value = travelAmt;

      closer += (closerTarget - closer) * (1 - Math.exp(-dt * 1.5));
      dim += (dimTarget - dim) * (1 - Math.exp(-dt * 3));
      renderer.toneMappingExposure = 1.05 * dim;

      // Camera dolly-in + soft parallax; the second chamber pulls a little closer.
      const dolly = easeOutCubic(clamp01(clockT / 5.5));
      const camZ = THREE.MathUtils.lerp(7.2, 5.6, dolly) - closer * 0.6;
      camera.position.x += (ndc.x * 0.28 - camera.position.x) * (1 - Math.exp(-dt * 2.0));
      camera.position.y += (0.35 + ndc.y * 0.18 - camera.position.y) * (1 - Math.exp(-dt * 2.0));
      camera.position.z = camZ;
      camera.lookAt(camTarget);
      // A wider lens mid-flight reads as speed.
      const fov = (camera.aspect < 0.8 ? 32 / Math.max(camera.aspect / 0.8, 0.55) : 32) + travelAmt * 9;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }

      // Pointer velocity decays when the mouse stops
      pointerVel.multiplyScalar(Math.exp(-dt * 8));

      // Spin relaxes back to the idle rotation speed
      spinVel += (BASE_SPIN - spinVel) * (1 - Math.exp(-dt * 0.9));
      spinVel = THREE.MathUtils.clamp(spinVel, -MAX_SPIN, MAX_SPIN);
      spin += spinVel * dt;

      // Damped spring wobble
      tiltVel.x += -tilt.x * 7.0 * dt;
      tiltVel.y += -tilt.y * 7.0 * dt;
      tiltVel.multiplyScalar(Math.exp(-dt * 2.4));
      tilt.addScaledVector(tiltVel, dt);
      tilt.clampScalar(-MAX_TILT, MAX_TILT);

      // Floating: spring back to centre + idle bob
      offsetVel.x += -offset.x * 5.0 * dt;
      offsetVel.y += -offset.y * 5.0 * dt;
      offsetVel.multiplyScalar(Math.exp(-dt * 2.2));
      offset.addScaledVector(offsetVel, dt);
      offset.clampScalar(-0.6, 0.6);

      floatGroup.position.set(
        offset.x + Math.sin(clockT * 0.43) * 0.05,
        offset.y + Math.sin(clockT * 0.9) * 0.07 + shared.uBloom.value * 0.16,
        // The flower goes on ahead into the next chamber and waits there.
        -travelAmt * 3.5,
      );
      tiltGroup.rotation.set(0.72 + tilt.x + Math.sin(clockT * 0.6) * 0.03, 0, tilt.y + Math.cos(clockT * 0.5) * 0.03);
      spinGroup.rotation.y = spin;

      hoverAmt += ((hovering ? 1 : 0) - hoverAmt) * (1 - Math.exp(-dt * 6));
      shared.uHover.value = hoverAmt;
      grain.uniforms.uTime!.value = clockT;

      composer.render(dt);

      // Adaptive DPR (only ever steps down). Frames are judged only while the
      // learner is active and the window has focus: an idle or background
      // window gets throttled by the browser, which is not a slow GPU.
      const active = now - lastActive < 5000 && document.hasFocus();
      if (active) {
        frameAcc += rawDt;
        frameCount++;
      }
      if (frameCount === 90) {
        const avg = frameAcc / frameCount;
        if (avg > 1 / 40 && dpr > 1) {
          dpr = Math.max(1, dpr - 0.25);
          resize();
          slowWindows = 0;
        } else if (avg > 1 / 30 && dpr <= 1) {
          // At the floor and still under 30 fps three times running: hand over to 2D.
          if (++slowWindows >= 3) callbacks.current.onSlow();
        } else slowWindows = 0;
        frameAcc = 0;
        frameCount = 0;
      }
    };
    raf = requestAnimationFrame(tick);
    callbacks.current.onReady?.();

    // Pause entirely when the tab is hidden.
    const onVis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        frameAcc = 0;
        frameCount = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVis);

    /* ---------------- cleanup ---------------- */
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      apiRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", markActive);
      arrive?.();
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      ro.disconnect();
      petalGeo.dispose();
      core.geo.dispose();
      dustGeo.dispose();
      bg.geometry.dispose();
      [crystalMat, coreMat, dustMat, bgMat].forEach((m) => m.dispose());
      coreMesh.dispose();
      bloom.dispose();
      output.dispose();
      grain.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={mountRef} aria-hidden className="absolute inset-0" />;
}
