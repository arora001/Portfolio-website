"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { rng } from "./rng";

/*
 * A portrait rebuilt from thousands of tiny "pixel" tiles.
 *  - Intro: tiles drift in from a scattered cloud and assemble the face.
 *  - Bright areas of the photo get bigger tiles, so the likeness comes from tile size, not colour.
 *  - Each tile is a tiny fake thumbnail (header bar / two-tone split / bright centre).
 *  - The cursor pushes tiles away; scrolling through the hero bursts them into 3D.
 */

type Props = {
  /** Path to a portrait image in /public, or null for the placeholder silhouette. */
  src: string | null;
  mobile: boolean;
  reduced: boolean;
  /** Tall wrapper element; scroll progress through it drives the burst. */
  scrollTarget: React.RefObject<HTMLElement | null>;
};

type Built = {
  geo: THREE.BufferGeometry;
  width: number;
  height: number;
};

const PORTRAIT_H = 5.2; // world units
const FOV = 35;
const CAM_Z = 10;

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
  const tmp = new THREE.Color();

  const push = (x: number, y: number, z: number, s: number, lum: number) => {
    target.push(x, y, z);
    scatter.push((rand() - 0.5) * 18, (rand() - 0.5) * 12, -6 + rand() * 10);
    const a = rand() * Math.PI * 2;
    const r = 2 + rand() * 6;
    explode.push(x * 1.6 + Math.cos(a) * r, y * 1.6 + Math.sin(a) * r, 2 + rand() * 8);
    size.push(s);
    // Mostly the photo's own light, with a tint of "thumbnail" colour; dark tiles stay dark.
    const pick = PALETTE[Math.floor(rand() * PALETTE.length)];
    tmp.setRGB(lum, lum, lum).lerp(pick, 0.2 + rand() * 0.35).multiplyScalar(0.2 + lum * 1.05);
    color.push(tmp.r, tmp.g, tmp.b);
    seed.push(rand());
    delay.push(0.1 + rand() * 0.6);
  };

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const i = (r * cols + col) * 4;
      const alpha = data[i + 3] / 255;
      const lum = ((0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255) * alpha;
      if (lum < 0.07) continue;
      const x = (col / cols - 0.5) * W + (rand() - 0.5) * cell * 0.15;
      const y = (0.5 - r / rows) * H;
      push(x, y, (rand() - 0.5) * 0.05, cell * (0.28 + 0.72 * Math.min(lum * 1.15, 1)), lum);
    }
  }

  // A sparse scatter of stray pixels, denser close to the portrait.
  const dust = Math.round(target.length / 3 / 40);
  for (let k = 0; k < dust; k++) {
    const spread = 0.6 + Math.pow(rand(), 2) * 1.8;
    push(
      (rand() - 0.5) * W * spread * 1.6,
      (rand() - 0.5) * H * spread * 0.8,
      (rand() - 0.5) * 2,
      cell * (0.3 + rand() * 0.5),
      0.25 + rand() * 0.6,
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
  return { geo, width: W, height: H };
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
varying vec3 vColor;
varying float vSeed;
varying float vAlpha;

float ease(float t){ return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) / 2.0; }

void main(){
  float p = ease(clamp((uIntro - aDelay) / 0.9, 0.0, 1.0));
  vec3 pos = mix(aScatter, position, p);

  // Gentle shimmer so the portrait feels alive.
  pos.xy += vec2(sin(uTime * 0.7 + aSeed * 40.0), cos(uTime * 0.6 + aSeed * 30.0)) * 0.006;

  // Cursor pushes tiles away and toward the camera.
  vec2 d = pos.xy - uMouse.xy;
  float f = smoothstep(0.9, 0.0, length(d)) * p;
  pos.xy += normalize(d + 1e-4) * f * 0.35;
  pos.z += f * 0.8;

  // Scroll bursts the portrait into 3D.
  float s = ease(clamp(uScroll, 0.0, 1.0));
  pos = mix(pos, aExplode, s);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / -mv.z * (1.0 + f * 0.8);

  vColor = aColor * (1.0 + f * 0.6);
  vSeed = aSeed;
  vAlpha = smoothstep(0.0, 0.25, uIntro) * (0.25 + 0.75 * p) * (1.0 - s * 0.4);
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
  if (h1 < 0.33)      c *= uv.y < 0.28 ? 1.35 : 0.85;                 // header bar
  else if (h1 < 0.66) c = mix(c, c.bgr * 1.1, step(h2, uv.x));         // two-tone split
  else                c *= 0.8 + 0.5 * smoothstep(0.45, 0.0, length(uv - 0.5)); // bright centre
  // Thin dark edge so tiles read as separate pixels.
  vec2 e = min(uv, 1.0 - uv);
  c *= mix(0.55, 1.0, step(0.08, min(e.x, e.y)));
  gl_FragColor = vec4(c, vAlpha);
}`;

/* ── Scene ───────────────────────────────────────────────────── */

function Portrait({ built, mobile, reduced, scrollTarget }: { built: Built } & Omit<Props, "src">) {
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
    u.uIntro.value = reduced ? 2 : Math.min(u.uIntro.value + dt * 0.55, 2);
    if (!reduced) u.uTime.value += dt;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));

    // Burst progress: how far we've scrolled through the tall hero wrapper.
    const el = scrollTarget.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const travel = Math.max(r.height - window.innerHeight, 1);
      u.uScroll.value = THREE.MathUtils.clamp(-r.top / travel, 0, 1);
    }

    // Cursor position on the portrait plane (in the points' local space).
    const pts = points.current!;
    ray.setFromCamera(pointer.current, state.camera);
    if (ray.ray.intersectPlane(plane, hit)) {
      pts.worldToLocal(hit);
      u.uMouse.value.lerp(hit, 0.2);
    }

    // Fit the portrait to the viewport (narrow screens) and sit it slightly high.
    const fit = Math.min(1, (state.viewport.width * 0.95) / built.width, (state.viewport.height * 0.86) / built.height);
    pts.scale.setScalar(fit);
    pts.position.y = mobile ? 0.5 : 0.35;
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

export default function PortraitParticles({ src, mobile, reduced, scrollTarget }: Props) {
  const [built, setBuilt] = useState<Built | null>(null);

  useEffect(() => {
    let alive = true;
    let made: Built | null = null;
    loadSource(src).then((source) => {
      if (!alive) return;
      made = build(source, mobile ? 72 : 120);
      setBuilt(made);
    });
    return () => {
      alive = false;
      made?.geo.dispose();
    };
  }, [src, mobile]);

  return (
    <Canvas
      camera={{ position: [0, 0, CAM_Z], fov: FOV }}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      gl={{ alpha: true, antialias: false }}
      style={{ pointerEvents: "none" }}
    >
      {built && <Portrait built={built} mobile={mobile} reduced={reduced} scrollTarget={scrollTarget} />}
    </Canvas>
  );
}
