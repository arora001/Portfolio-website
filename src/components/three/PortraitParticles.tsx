"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { site } from "@/content/site";
import { snoise3 } from "./glsl";
import { createProjectGraphic, type ProjectGraphicId, type ProjectGraphicRenderer } from "./projectGraphics";
import { rng } from "./rng";

/*
 * A portrait rebuilt from thousands of tiny "pixel" tiles.
 *  - Intro: tiles drift in from a scattered cloud and assemble the face.
 *  - Bright areas of the photo get bigger tiles, so the likeness comes from tile size, not colour.
 *  - Each tile is a tiny fake thumbnail (header bar / two-tone split / bright centre).
 *  - Project shader panels seed directly as tiny pixels inside the portrait, then bloom out into
 *    a 3D corridor opposite each project as you scroll into Selected Work.
 */

type Props = {
  /** Path to a portrait image in /public, or null for the placeholder silhouette. */
  src: string | null;
  mobile: boolean;
  reduced: boolean;
  /** Tall wrapper element; scroll progress through it drives the hero burst. */
  scrollTarget: React.RefObject<HTMLElement | null>;
  /** Selected work section element; syncs 3D panel corridor alignment to each project. */
  workTarget?: React.RefObject<HTMLElement | null>;
  /** Whether the intro veil has lifted and particle assembly can begin. */
  ready?: boolean;
  /** Called as soon as the image is loaded and geometry is built. */
  onReady?: () => void;
};

type Built = {
  geo: THREE.BufferGeometry;
  width: number;
  height: number;
  cellSize: number;
  pixelSeeds: [number, number, number][];
};

type SceneSync = {
  burst: number;
  emerge: number;
  intro: number;
  fit: number;
  portraitY: number;
};

const PORTRAIT_H = 5.2; // world units
const FOV = 35;
const CAM_Z = 10;
const FIRST_PANEL_Z = -9.5;
const PANEL_STEP_Z = 5.2;
const VIEW_DIST = 6.2;
/** Speed at which uIntro advances per second. Higher = faster assembly. */
const PARTICLE_SPEED = 0.65;

const PALETTE = ["#ffffff", "#dfe6ff", "#5a7dff", "#7c5cff", "#2ec5ff", "#ff7ae0", "#ffd23f", "#1fd1a5", "#9aa3b5"].map(
  (c) => new THREE.Color(c),
);

/* ── Placeholder silhouette, side-lit, drawn when no photo is set ── */

function drawPlaceholder(): HTMLCanvasElement {
  const w = 400;
  const h = 500;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;

  // Everything is lit by one hard key light from the upper right, so the left side falls into shadow.
  const key = (x0: number, y0: number, r: number) => {
    const grad = g.createRadialGradient(x0, y0, 0, x0, y0, r);
    grad.addColorStop(0, "rgb(255,255,255)");
    grad.addColorStop(0.35, "rgb(170,170,170)");
    grad.addColorStop(0.7, "rgb(55,55,55)");
    grad.addColorStop(1, "rgb(0,0,0)");
    return grad;
  };

  // Shoulders
  g.fillStyle = key(300, 330, 260);
  g.beginPath();
  g.moveTo(0, h);
  g.bezierCurveTo(10, 405, 80, 362, 150, 345);
  g.lineTo(250, 345);
  g.bezierCurveTo(330, 362, 390, 405, w, h);
  g.closePath();
  g.fill();

  // Neck (mostly in shadow under the jaw)
  g.fillStyle = key(250, 250, 140);
  g.fillRect(165, 255, 80, 100);

  // Head
  g.fillStyle = key(265, 120, 210);
  g.beginPath();
  g.ellipse(205, 175, 92, 122, 0, 0, Math.PI * 2);
  g.fill();

  // Soft jaw shadow so the head separates from the neck
  g.fillStyle = "rgba(0,0,0,0.3)";
  g.beginPath();
  g.ellipse(210, 268, 70, 14, 0, 0, Math.PI * 2);
  g.fill();

  // Speckle so tile sizes vary like real skin/hair texture
  const rand = rng(3);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "0,0,0"},${rand() * 0.25})`;
    g.fillRect(rand() * w, rand() * h, 3, 3);
  }

  // Fade the bottom so the shoulders dissolve instead of ending on a hard edge.
  const fade = g.createLinearGradient(0, h * 0.72, 0, h);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  g.globalCompositeOperation = "destination-in";
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over";
  return c;
}

function loadSource(src: string | null): Promise<CanvasImageSource & { width: number; height: number }> {
  if (!src) return Promise.resolve(drawPlaceholder());
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(drawPlaceholder());
    img.src = src;
  });
}

/* ── Sample the image into tiles ─────────────────────────────── */

function build(source: CanvasImageSource & { width: number; height: number }, cols: number): Built {
  const aspect = source.width / source.height;
  const rows = Math.round(cols / aspect);
  const c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(source, 0, 0, cols, rows);
  const data = g.getImageData(0, 0, cols, rows).data;

  const H = PORTRAIT_H;
  const W = H * aspect;
  const cell = W / cols;
  const rand = rng(11);

  const target: number[] = [];
  const scatter: number[] = [];
  const explode: number[] = [];
  const size: number[] = [];
  const color: number[] = [];
  const seed: number[] = [];
  const delay: number[] = [];
  const isNoise: number[] = [];
  const tmp = new THREE.Color();

  const photo = new THREE.Color();
  const push = (
    x: number,
    y: number,
    z: number,
    s: number,
    lum: number,
    rgb?: [number, number, number],
    noiseVal = 0,
    customExplodeZ?: number,
  ) => {
    target.push(x, y, z);
    scatter.push((rand() - 0.5) * 18, (rand() - 0.5) * 12, -6 + rand() * 10);
    const a = rand() * Math.PI * 2;
    const r = 2 + rand() * 8;
    const ez = customExplodeZ ?? THREE.MathUtils.lerp(6, -34, Math.pow(rand(), 0.75));
    explode.push(
      x * 1.8 + Math.cos(a) * r * (1.0 + Math.abs(ez) * 0.08),
      y * 1.8 + Math.sin(a) * r * (1.0 + Math.abs(ez) * 0.08),
      ez,
    );
    size.push(s);
    // Darken & enrich tones for a deeper, contrast-rich portrait
    tmp.setRGB(lum * 0.75, lum * 0.75, lum * 0.75);
    if (rgb) tmp.lerp(photo.setRGB(...rgb), 0.65);
    const pick = PALETTE[Math.floor(rand() * PALETTE.length)];
    tmp.lerp(pick, 0.06 + rand() * 0.1).multiplyScalar(0.42 + lum * 0.52);
    color.push(tmp.r, tmp.g, tmp.b);
    seed.push(rand());
    delay.push(0.08 + rand() * 0.55);
    isNoise.push(noiseVal);
  };

  // Pass 1: which cells belong to the subject?
  // A cut-out PNG (has transparency) uses its alpha; an opaque photo falls back to "not too dark".
  let masked = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 230) {
      masked = true;
      break;
    }
  }
  const cells: { col: number; row: number; lum: number; rgb: [number, number, number] }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = (row * cols + col) * 4;
      const alpha = data[i + 3] / 255;
      const rgb: [number, number, number] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
      const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      if (masked ? alpha < 0.45 : lum * alpha < 0.07) continue;
      cells.push({ col, row, lum, rgb });
    }
  }

  // Pass 2: stretch brightness across the subject so features read in tile size, whatever the exposure.
  const sorted = cells.map((c) => c.lum).sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.04)] ?? 0;
  const hi = sorted[Math.floor(sorted.length * 0.97)] ?? 1;
  for (const c of cells) {
    const n = Math.pow(THREE.MathUtils.clamp((c.lum - lo) / Math.max(hi - lo, 1e-3), 0, 1), 0.85);
    const x = (c.col / cols - 0.5) * W + (rand() - 0.5) * cell * 0.15;
    const y = (0.5 - c.row / rows) * H;
    // Dissolve toward the bottom and side edges of the image so a cropped photo never ends on a hard line.
    const v = c.row / rows;
    const h = Math.min(c.col, cols - 1 - c.col) / cols;
    const fade = (1 - THREE.MathUtils.smoothstep(v, 0.68, 1)) * THREE.MathUtils.smoothstep(h, 0, 0.1);
    if (rand() > fade * 1.15) continue;
    push(
      x,
      y,
      (rand() - 0.5) * 0.05,
      cell * (0.48 + 0.78 * n) * (0.75 + 0.25 * fade),
      n * (0.65 + 0.35 * fade),
      c.rgb,
      0.0,
    );
  }

  // Record subject tile count before dust noise is appended so panel seeds snap to real portrait pixels.
  const subjectCount = target.length / 3;
  const projectCount = site.projects.length;
  const anchorZones: [number, number][] = [
    [0.16 * W, 0.06 * H],
    [-0.16 * W, 0.08 * H],
    [0.24 * W, -0.14 * H],
    [-0.22 * W, -0.14 * H],
  ];
  const usedIndices = new Set<number>();
  const pixelSeeds: [number, number, number][] = [];
  for (let p = 0; p < projectCount; p++) {
    const zone = anchorZones[p % anchorZones.length];
    const extraRing = Math.floor(p / anchorZones.length);
    const ax = zone[0] * (1 + extraRing * 0.25);
    const ay = zone[1] - extraRing * 0.12 * H;

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let j = 0; j < subjectCount; j++) {
      if (usedIndices.has(j)) continue;
      const dx = target[j * 3] - ax;
      const dy = target[j * 3 + 1] - ay;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist) {
        bestDist = d2;
        bestIdx = j;
      }
    }
    usedIndices.add(bestIdx);
    pixelSeeds.push(
      subjectCount > 0
        ? [target[bestIdx * 3], target[bestIdx * 3 + 1], target[bestIdx * 3 + 2] + 0.04]
        : [ax, ay, 0.04],
    );
  }

  // A scatter of stray noise pixels that float dynamically around the portrait and flight path
  const dust = Math.round(target.length / 3 / 14);
  for (let k = 0; k < dust; k++) {
    const spread = 0.6 + Math.pow(rand(), 2) * 2.5;
    const dustZ = THREE.MathUtils.lerp(8, -36, rand());
    push(
      (rand() - 0.5) * W * spread * 2.2,
      (rand() - 0.5) * H * spread * 1.5,
      (rand() - 0.5) * 4,
      cell * (0.45 + rand() * 0.65),
      0.35 + rand() * 0.35,
      undefined,
      1.0,
      dustZ,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(target, 3));
  geo.setAttribute("aScatter", new THREE.Float32BufferAttribute(scatter, 3));
  geo.setAttribute("aExplode", new THREE.Float32BufferAttribute(explode, 3));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
  geo.setAttribute("aColor", new THREE.Float32BufferAttribute(color, 3));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  geo.setAttribute("aDelay", new THREE.Float32BufferAttribute(delay, 1));
  geo.setAttribute("aNoise", new THREE.Float32BufferAttribute(isNoise, 1));
  return { geo, width: W, height: H, cellSize: cell, pixelSeeds };
}

/* ── Shaders ─────────────────────────────────────────────────── */

const vert = /* glsl */ `
uniform float uIntro;
uniform float uScroll;
uniform float uTime;
uniform float uScale;
uniform vec3 uMouse;
attribute vec3 aScatter;
attribute vec3 aExplode;
attribute float aSize;
attribute vec3 aColor;
attribute float aSeed;
attribute float aDelay;
attribute float aNoise;
varying vec3 vColor;
varying float vSeed;
varying float vAlpha;

float ease(float t){ return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) / 2.0; }

void main(){
  float p = ease(clamp((uIntro - aDelay) / 0.85, 0.0, 1.0));
  vec3 pos = mix(aScatter, position, p);

  // Dynamic distortion waves on the portrait face tiles
  float t = uTime * 1.35;
  float waveX = sin(pos.y * 2.2 + t * 1.1 + aSeed * 6.28) * cos(pos.x * 1.8 + t * 0.7);
  float waveY = cos(pos.x * 2.0 - t * 0.95 + aSeed * 4.14) * sin(pos.y * 1.6 + t * 0.85);
  float waveZ = sin((pos.x + pos.y) * 2.5 + t * 1.3);
  vec3 faceDistort = vec3(waveX * 0.042, waveY * 0.038, waveZ * 0.065);
  vec3 microWobble = vec3(
    sin(uTime * 2.5 + aSeed * 50.0),
    cos(uTime * 2.1 + aSeed * 42.0),
    sin(uTime * 1.8 + aSeed * 35.0)
  ) * 0.015;

  // Active floating 3D drift for noise and scatter particles
  vec3 noiseDrift = vec3(
    sin(uTime * 0.75 + aSeed * 30.0 + pos.y * 1.4) * 0.28 + cos(uTime * 0.4 + aSeed * 14.0) * 0.15,
    cos(uTime * 0.7 + aSeed * 25.0 + pos.x * 1.4) * 0.28 + sin(uTime * 0.45 + aSeed * 18.0) * 0.15,
    sin(uTime * 0.6 + aSeed * 20.0) * 0.32
  );

  // Combine continuous live motion for both face tiles and noise
  vec3 liveMotion = mix(faceDistort + microWobble, noiseDrift, aNoise);
  pos += liveMotion * (0.35 + 0.65 * p);

  // Scroll bursts the portrait into 3D.
  float s = ease(clamp(uScroll, 0.0, 1.0));

  // Continuous 3D harmonic wave drift field for exploded particles — NEVER STOPS MOVING
  vec3 burstDrift = vec3(
    sin(uTime * 0.65 + aSeed * 42.0 + aExplode.y * 0.7) * 0.42 + cos(uTime * 0.3 + aSeed * 18.0) * 0.22,
    cos(uTime * 0.55 + aSeed * 36.0 + aExplode.x * 0.7) * 0.42 + sin(uTime * 0.32 + aSeed * 22.0) * 0.22,
    sin(uTime * 0.45 + aSeed * 28.0 + aExplode.z * 0.4) * 0.55
  );
  vec3 explodedPos = aExplode + burstDrift;

  // Mix to exploded position while keeping continuous live motion!
  pos = mix(pos, explodedPos, s);

  // Cursor pushes tiles away and toward the camera.
  vec2 d = pos.xy - uMouse.xy;
  float f = smoothstep(1.1, 0.0, length(d));
  pos.xy += normalize(d + 1e-4) * f * 0.35;
  pos.z += f * 0.8;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  // Size modulation: noise particles also shimmer subtly in size
  float sizePulse = mix(1.0, 1.0 + sin(uTime * 2.2 + aSeed * 20.0) * 0.22, aNoise);
  gl_PointSize = aSize * uScale / -mv.z * (1.0 + f * 0.8) * sizePulse;

  vColor = aColor * (1.0 + f * 0.4);
  vSeed = aSeed;

  // Solid, reduced-transparency alpha curve: fully opaque when assembled, stays present when exploded
  float alphaBase = mix(0.85 + 0.15 * p, 0.6 + 0.4 * sin(uTime * 1.4 + aSeed * 10.0), aNoise);
  vAlpha = smoothstep(0.0, 0.1, uIntro) * alphaBase * (1.0 - s * 0.15);
}`;

const frag = /* glsl */ `
varying vec3 vColor;
varying float vSeed;
varying float vAlpha;
float hash(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  vec2 uv = gl_PointCoord;
  vec3 c = vColor;
  float h1 = hash(vSeed * 17.1);
  float h2 = hash(vSeed * 91.7);
  // Each tile is a tiny fake thumbnail.
  if (h1 < 0.33)      c *= uv.y < 0.28 ? 1.35 : 0.88;                 // header bar
  else if (h1 < 0.66) c = mix(c, c.bgr * 1.1, step(h2, uv.x));         // two-tone split
  else                c *= 0.85 + 0.45 * smoothstep(0.45, 0.0, length(uv - 0.5)); // bright centre

  // Thin dark edge so tiles read as separate pixels.
  vec2 e = min(uv, 1.0 - uv);
  c *= mix(0.5, 1.0, step(0.08, min(e.x, e.y)));

  // Darken and enrich depth: contrast-rich, deep tones
  c = pow(c, vec3(1.15)) * 0.82;

  // Reduced transparency: rich, solid opaque pixels
  gl_FragColor = vec4(c, clamp(vAlpha * 1.35, 0.0, 1.0));
}`;

/* ── Void-style Project Panels: emerge from image pixels ─────── */

const panelVert = /* glsl */ `
varying vec2 vUv;
varying float vViewDist;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const panelFrag = /* glsl */ `
uniform float uTime;
uniform float uIntro;
uniform float uEmerge;
uniform float uHasTex;
uniform sampler2D uTex;
uniform vec3 uA;
uniform vec3 uB;
varying vec2 vUv;
varying float vViewDist;
${snoise3}

// Evaluate rounded/box SDF, glowing border, and interior mask for a single chromatic channel UV.
vec3 evalChromaLayer(vec2 uv, float corner) {
  vec2 q = abs(uv - 0.5) - (0.5 - corner);
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  float inside = 1.0 - smoothstep(-0.003, 0.003, dist);
  float quadEdgeFade = 1.0 - smoothstep(0.03, 0.075, max(q.x, q.y) - corner);
  float border = exp(-abs(dist) * 200.0) * 0.9 + (1.0 - smoothstep(0.0, 0.011, abs(dist))) * 0.95;
  float halo = exp(-max(dist, 0.0) * 55.0) * 0.24 * quadEdgeFade;
  return vec3(inside, border, halo);
}

void main() {
  // Expand UV space past [0,1] so chromatic borders & soft bloom halo never clip on the quad edge.
  vec2 pUv = (vUv - 0.5) * 1.16 + 0.5;

  // Chromatic aberration and rim flare grow cleanly as the tiny portrait pixel becomes a floating panel.
  float ca = mix(0.002, uHasTex > 0.5 ? 0.004 : 0.012, uEmerge);
  float rimGain = mix(0.35, 1.0, uEmerge);
  float corner = mix(0.0, 0.022, smoothstep(0.25, 0.9, uEmerge)) * uHasTex;
  vec2 shift = vec2(ca, ca * 0.85);

  vec3 lR = evalChromaLayer(pUv + shift, corner);
  vec3 lG = evalChromaLayer(pUv, corner);
  vec3 lB = evalChromaLayer(pUv - shift, corner);

  float nR = snoise(vec3((pUv + shift * 0.5) * 2.2, uTime * 0.15));
  float nG = snoise(vec3(pUv * 2.2, uTime * 0.15));
  float nB = snoise(vec3((pUv - shift * 0.5) * 2.2, uTime * 0.15));

  float seedR = mix(uA.r, uB.r, smoothstep(-0.6, 0.8, nR + pUv.y - 0.5)) * 0.85;
  float seedG = mix(uA.g, uB.g, smoothstep(-0.6, 0.8, nG + pUv.y - 0.5)) * 0.85;
  float seedB = mix(uA.b, uB.b, smoothstep(-0.6, 0.8, nB + pUv.y - 0.5)) * 0.85;

  float r;
  float g;
  float b;
  float contentMix = uHasTex > 0.5 ? smoothstep(0.14, 0.62, uEmerge) : 0.0;

  if (uHasTex > 0.5) {
    float texCa = mix(0.01, 0.0005, smoothstep(0.35, 0.95, uEmerge));
    vec2 texShift = vec2(texCa, texCa * 0.65);
    float tR = texture2D(uTex, clamp(pUv + texShift, 0.0, 1.0)).r;
    float tG = texture2D(uTex, clamp(pUv, 0.0, 1.0)).g;
    float tB = texture2D(uTex, clamp(pUv - texShift, 0.0, 1.0)).b;
    float rimScale = mix(1.0, 0.5, contentMix);

    r = mix(seedR, tR, contentMix) * lR.x + (lR.y + lR.z) * rimGain * rimScale;
    g = mix(seedG, tG, contentMix) * lG.x + (lG.y + lG.z) * rimGain * rimScale;
    b = mix(seedB, tB, contentMix) * lB.x + (lB.y + lB.z) * rimGain * rimScale;
  } else {
    r = seedR * lR.x + (lR.y + lR.z) * rimGain;
    g = seedG * lG.x + (lG.y + lG.z) * rimGain;
    b = seedB * lB.x + (lB.y + lB.z) * rimGain;
  }

  float bodyMask = max(lG.x, max(lR.x, lB.x) * 0.55);
  float rimAlpha = clamp(max(max(lR.y + lR.z, lG.y + lG.z), lB.y + lB.z) * rimGain, 0.0, 1.0);
  float bodyAlpha = mix(0.88, uHasTex > 0.5 ? 0.985 : 0.96, uEmerge);
  float baseAlpha = max(bodyMask * bodyAlpha, rimAlpha * mix(1.0, 0.65, contentMix));

  float introFade = smoothstep(0.15, 0.95, uIntro);
  float distFade = 1.0 - smoothstep(14.0, 32.0, vViewDist);
  float alpha = baseAlpha * introFade * mix(1.0, distFade, uEmerge);

  if (alpha < 0.006) discard;
  gl_FragColor = vec4(clamp(vec3(r, g, b), 0.0, 1.35), alpha);
}`;

function ProjectPanel({
  index,
  colors,
  graphicId,
  seedPos,
  cellSize,
  mobile,
  reduced,
  syncRef,
}: {
  index: number;
  colors: [string, string];
  graphicId?: ProjectGraphicId;
  seedPos: [number, number, number];
  cellSize: number;
  mobile: boolean;
  reduced: boolean;
  syncRef: React.RefObject<SceneSync>;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const emergeSmooth = useRef(0);
  const playTimeRef = useRef(0);
  const graphicRef = useRef<{
    renderer: ProjectGraphicRenderer;
    ctx: CanvasRenderingContext2D;
    tex: THREE.CanvasTexture;
  } | null>(null);

  const fallbackTex = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  }, []);

  useEffect(() => () => fallbackTex.dispose(), [fallbackTex]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: index * 10 },
      uIntro: { value: 0 },
      uEmerge: { value: 0 },
      uHasTex: { value: 0 },
      uTex: { value: fallbackTex as THREE.Texture },
      uA: { value: new THREE.Color(colors[0]) },
      uB: { value: new THREE.Color(colors[1]) },
    }),
    [colors, index, fallbackTex],
  );

  useEffect(() => {
    const mat = matRef.current;
    if (!graphicId || !mat) return;

    const renderer = createProjectGraphic(graphicId, mobile);
    if (!renderer) return;

    const canvas = document.createElement("canvas");
    canvas.width = renderer.width;
    canvas.height = renderer.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    renderer.render(ctx, 0, reduced);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    mat.uniforms.uTex.value = tex;
    mat.uniforms.uHasTex.value = 1;
    playTimeRef.current = 0;
    graphicRef.current = { renderer, ctx, tex };

    return () => {
      graphicRef.current = null;
      mat.uniforms.uHasTex.value = 0;
      mat.uniforms.uTex.value = fallbackTex;
      tex.dispose();
      renderer.dispose?.();
    };
  }, [graphicId, mobile, reduced, fallbackTex]);

  const hasGraphic = Boolean(graphicId);
  const panelW = hasGraphic ? 3.24 : 2.95;
  const panelH = hasGraphic ? 1.8225 : 2.05;
  const side = index % 2 === 0 ? 1 : -1;
  const targetZ = FIRST_PANEL_Z - index * PANEL_STEP_Z;

  useFrame((state, dt) => {
    const m = meshRef.current;
    const mat = matRef.current;
    if (!m || !mat) return;

    const sync = syncRef.current;
    if (!reduced) mat.uniforms.uTime.value += dt;
    mat.uniforms.uIntro.value = sync.intro;

    // Stagger each project's emergence out of the portrait pixels during the burst into #work
    const staggerStart = index * 0.07;
    const targetEmerge = THREE.MathUtils.smoothstep(sync.emerge, staggerStart, Math.min(staggerStart + 0.68, 1.0));
    emergeSmooth.current = reduced ? targetEmerge : THREE.MathUtils.lerp(emergeSmooth.current, targetEmerge, 0.14);
    const e = emergeSmooth.current;
    const easedE = e * e * (3 - 2 * e);
    mat.uniforms.uEmerge.value = easedE;

    // Advance coded motion-graphic canvas texture only while emerged & near the camera
    const gState = graphicRef.current;
    if (gState) {
      if (easedE < 0.04) {
        if (playTimeRef.current !== 0) {
          playTimeRef.current = 0;
          gState.renderer.render(gState.ctx, 0, reduced);
          gState.tex.needsUpdate = true;
        }
      } else if (!reduced && Math.abs(state.camera.position.z - targetZ) < 18) {
        playTimeRef.current = (playTimeRef.current + Math.min(dt, 0.05)) % gState.renderer.duration;
        gState.renderer.render(gState.ctx, playTimeRef.current, false);
        gState.tex.needsUpdate = true;
      }
    }

    // Tiny pixel-sized starting frame embedded in the user's portrait
    const seedX = seedPos[0] * sync.fit;
    const seedY = seedPos[1] * sync.fit + sync.portraitY;
    const seedZ = seedPos[2] * sync.fit + 0.04;
    const seedScale = Math.max((cellSize * sync.fit * 2.1) / 2.54, 0.02);

    // Void-style 3D station opposite the alternating text column (stays within viewport bounds)
    const aspect = state.size.width / Math.max(state.size.height, 1);
    const halfHAtPanel = VIEW_DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const halfWAtPanel = halfHAtPanel * aspect;
    const fullScale = mobile
      ? Math.min(0.65, (halfWAtPanel * 1.65) / panelW)
      : hasGraphic
        ? Math.min(1.0, (halfWAtPanel * 0.96) / (panelW * 0.5))
        : 1.0;
    const endX =
      side *
      (mobile
        ? Math.min(0.45, halfWAtPanel * 0.22)
        : Math.min(1.52, Math.max(0.6, halfWAtPanel - panelW * fullScale * 0.48)));
    const endY = Math.sin(state.clock.elapsedTime * 0.6 + index) * 0.14;

    // Arc gently outward as it peels off from the portrait into the corridor
    const arcX = Math.sin(easedE * Math.PI) * side * 0.38;
    m.position.set(
      THREE.MathUtils.lerp(seedX, endX, easedE) + arcX,
      THREE.MathUtils.lerp(seedY, endY, easedE),
      THREE.MathUtils.lerp(seedZ, targetZ, easedE),
    );

    const sc = THREE.MathUtils.lerp(seedScale, fullScale, Math.pow(easedE, 0.72));
    m.scale.setScalar(sc);

    // Panels stay flat as portrait pixels, then angle toward the camera down the Void corridor
    const dz = THREE.MathUtils.clamp((state.camera.position.z - targetZ) / 9, 0, 1);
    const targetRotY = side * THREE.MathUtils.lerp(-0.82, -0.18, 1 - dz);
    m.rotation.y = THREE.MathUtils.lerp(0, targetRotY, easedE);
  });

  return (
    <mesh
      ref={meshRef}
      frustumCulled={false}
      scale={0.02}
      position={[seedPos[0], seedPos[1] + (mobile ? 0.5 : 0.35), seedPos[2] + 0.04]}
    >
      <planeGeometry key={`${panelW}-${panelH}`} args={[panelW, panelH]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={panelVert}
        fragmentShader={panelFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/* ── Camera Rig: Scroll drives flight through portrait & work ── */

function Rig({
  scrollTarget,
  workTarget,
  mobile,
  syncRef,
}: {
  scrollTarget: React.RefObject<HTMLElement | null>;
  workTarget?: React.RefObject<HTMLElement | null>;
  mobile: boolean;
  syncRef: React.RefObject<SceneSync>;
}) {
  useFrame((state) => {
    const sy = window.scrollY;
    const vh = window.innerHeight || 900;
    const midY = vh * 0.5;

    // 1. Hero burst progress
    let burst = 0;
    let heroTravel = vh;
    const el = scrollTarget.current;
    if (el) {
      const r = el.getBoundingClientRect();
      heroTravel = Math.max(r.height - vh, 1);
      burst = THREE.MathUtils.clamp(-r.top / heroTravel, 0, 1);
    }
    syncRef.current.burst = burst;

    // 2. Align camera Z with #work project articles when workTarget is provided
    const workEl = workTarget?.current;
    const count = site.projects.length;
    const lastPanelZ = FIRST_PANEL_Z - Math.max(count - 1, 0) * PANEL_STEP_Z;
    let targetZ = CAM_Z;
    let emerge = burst;

    const firstArticle = workEl?.querySelector('[data-project-index="0"]');
    const lastArticle = workEl?.querySelector(`[data-project-index="${Math.max(count - 1, 0)}"]`);

    if (firstArticle && lastArticle) {
      const r0 = firstArticle.getBoundingClientRect();
      const rLast = lastArticle.getBoundingClientRect();
      const syProj0 = Math.max(sy + (r0.top + r0.height * 0.5) - midY, heroTravel * 0.75);
      const syProjLast = Math.max(sy + (rLast.top + rLast.height * 0.5) - midY, syProj0 + 1);
      const maxScroll = Math.max(document.documentElement.scrollHeight - vh, syProjLast + 1);

      emerge = THREE.MathUtils.clamp(sy / Math.max(syProj0 * 0.85, 1), 0, 1);

      if (sy <= syProj0) {
        const t = THREE.MathUtils.clamp(sy / Math.max(syProj0, 1), 0, 1);
        const eased = t * t * (3 - 2 * t);
        targetZ = THREE.MathUtils.lerp(CAM_Z, FIRST_PANEL_Z + VIEW_DIST, eased);
      } else if (sy <= syProjLast) {
        const t = THREE.MathUtils.clamp((sy - syProj0) / Math.max(syProjLast - syProj0, 1), 0, 1);
        targetZ = THREE.MathUtils.lerp(FIRST_PANEL_Z + VIEW_DIST, lastPanelZ + VIEW_DIST, t);
      } else {
        const t = THREE.MathUtils.clamp((sy - syProjLast) / Math.max(maxScroll - syProjLast, 1), 0, 1);
        targetZ = THREE.MathUtils.lerp(lastPanelZ + VIEW_DIST, Math.min(-34, lastPanelZ - 10), t);
      }
    } else {
      const max = document.documentElement.scrollHeight - vh;
      const p = max > 0 ? THREE.MathUtils.clamp(sy / max, 0, 1) : 0;
      const flyProgress = THREE.MathUtils.smoothstep(p, 0.08, 0.92);
      targetZ = THREE.MathUtils.lerp(CAM_Z, -32, flyProgress);
      emerge = THREE.MathUtils.clamp(burst * 1.15, 0, 1);
    }

    syncRef.current.emerge = emerge;

    const cam = state.camera;
    cam.position.z = THREE.MathUtils.lerp(cam.position.z, targetZ, 0.09);

    // Gentle parallax from cursor
    cam.position.x = THREE.MathUtils.lerp(cam.position.x, state.pointer.x * (mobile ? 0.15 : 0.4), 0.05);
    cam.position.y = THREE.MathUtils.lerp(
      cam.position.y,
      (mobile ? 0.35 : 0.25) + state.pointer.y * 0.2,
      0.05,
    );
    cam.lookAt(cam.position.x * 0.4, cam.position.y * 0.4, cam.position.z - 10);
  });
  return null;
}

/* ── Portrait Scene ─────────────────────────────────────────── */

function Portrait({
  built,
  mobile,
  reduced,
  syncRef,
  ready = true,
}: {
  built: Built;
  mobile: boolean;
  reduced: boolean;
  syncRef: React.RefObject<SceneSync>;
  ready?: boolean;
}) {
  const points = useRef<THREE.Points>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const pointer = useRef(new THREE.Vector2(9, 9));
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const uniforms = useMemo(
    () => ({
      uIntro: { value: 0 },
      uScroll: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
    }),
    [],
  );

  // The text overlay sits above the canvas, so track the pointer at window level.
  useEffect(() => {
    const move = (e: PointerEvent) =>
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame((state, dt) => {
    const u = mat.current!.uniforms;
    if (ready) {
      u.uIntro.value = reduced ? 2 : Math.min(u.uIntro.value + dt * PARTICLE_SPEED, 2);
    }
    if (!reduced) u.uTime.value += dt;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    u.uScroll.value = syncRef.current.burst;

    // Cursor position on the portrait plane (in the points' local space).
    const pts = points.current!;
    ray.setFromCamera(pointer.current, state.camera);
    if (ray.ray.intersectPlane(plane, hit)) {
      pts.worldToLocal(hit);
      u.uMouse.value.lerp(hit, 0.2);
    }

    // Fit the portrait to the viewport (narrow screens) and sit it slightly high.
    const fit = Math.min(1, (state.viewport.width * 0.95) / built.width, (state.viewport.height * 0.86) / built.height);
    const py = mobile ? 0.5 : 0.35;
    pts.scale.setScalar(fit);
    pts.position.y = py;

    syncRef.current.intro = u.uIntro.value;
    syncRef.current.fit = fit;
    syncRef.current.portraitY = py;
  });

  return (
    <points ref={points} geometry={built.geo} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

export default function PortraitParticles({
  src,
  mobile,
  reduced,
  scrollTarget,
  workTarget,
  ready = true,
  onReady,
}: Props) {
  const [built, setBuilt] = useState<Built | null>(null);
  const syncRef = useRef<SceneSync>({
    burst: 0,
    emerge: 0,
    intro: 0,
    fit: 1,
    portraitY: mobile ? 0.5 : 0.35,
  });

  useEffect(() => {
    let alive = true;
    let made: Built | null = null;
    loadSource(src).then((source) => {
      if (!alive) return;
      made = build(source, mobile ? 80 : 140);
      setBuilt(made);
      onReady?.();
    });
    return () => {
      alive = false;
      made?.geo.dispose();
    };
  }, [src, mobile, onReady]);

  return (
    <Canvas
      camera={{ position: [0, 0, CAM_Z], fov: FOV, near: 0.1, far: 80 }}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      gl={{ alpha: true, antialias: false }}
      style={{ pointerEvents: "none" }}
    >
      <Rig scrollTarget={scrollTarget} workTarget={workTarget} mobile={mobile} syncRef={syncRef} />
      {built && (
        <>
          <Portrait
            built={built}
            mobile={mobile}
            reduced={reduced}
            syncRef={syncRef}
            ready={ready}
          />
          {site.projects.map((p, i) => (
            <ProjectPanel
              key={p.slug}
              index={i}
              colors={p.palette}
              graphicId={p.graphic}
              seedPos={built.pixelSeeds[i] ?? [0, 0, 0.04]}
              cellSize={built.cellSize}
              mobile={mobile}
              reduced={reduced}
              syncRef={syncRef}
            />
          ))}
        </>
      )}
    </Canvas>
  );
}
