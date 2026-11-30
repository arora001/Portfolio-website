"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { snoise3 } from "./glsl";
import { rng } from "./rng";
import { site } from "@/content/site";

type Props = { mobile: boolean; reduced: boolean };

/** Scroll progress 0→1 across the whole document. */
function scrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? THREE.MathUtils.clamp(window.scrollY / max, 0, 1) : 0;
}

const CAM_START = 6;
const CAM_END = -40;

/* ── Morphing blob ───────────────────────────────────────────── */

const blobVert = /* glsl */ `
uniform float uTime;
uniform vec2 uMouse;
uniform float uAmp;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDisp;
${snoise3}
void main(){
  vec3 n = normalize(normal);
  // Mouse pulls a bulge toward the cursor direction.
  vec3 mdir = normalize(vec3(uMouse * 1.4, 0.9));
  float pull = pow(max(dot(n, mdir), 0.0), 4.0) * length(uMouse) * 0.55;
  float d = snoise(n * 1.3 + uTime * 0.22) * 0.32 + snoise(n * 3.2 - uTime * 0.35) * 0.08;
  d = d * uAmp + pull;
  vDisp = d;
  vec3 pos = position + n * d;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vNormal = normalize(normalMatrix * n);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const blobFrag = /* glsl */ `
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDisp;
void main(){
  float fres = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.4);
  vec3 violet = vec3(0.49, 0.36, 1.0);
  vec3 cyan   = vec3(0.0, 0.88, 1.0);
  vec3 ember  = vec3(1.0, 0.45, 0.2);
  vec3 base = mix(vec3(0.02, 0.01, 0.06), violet * 0.6, smoothstep(-0.3, 0.4, vDisp));
  vec3 rim  = mix(cyan, ember, smoothstep(-0.1, 0.35, vDisp + sin(uTime * 0.4) * 0.1));
  vec3 col = base + rim * fres * 1.35;  // slightly >1 so bloom picks up the rim
  gl_FragColor = vec4(col, 1.0);
}`;

function Blob({ mobile, reduced }: Props) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uAmp: { value: 1 } }),
    [],
  );

  useFrame((state, dt) => {
    const u = mat.current!.uniforms;
    if (!reduced) u.uTime.value += dt;
    u.uMouse.value.lerp(state.pointer, 0.06);
    const p = scrollProgress();
    const cz = state.camera.position.z;
    const m = mesh.current!;
    // Centre stage in the hero, then recedes into the distance like a moon that travels with the camera.
    const drift = THREE.MathUtils.smoothstep(p, 0, 0.12);
    m.position.set(
      THREE.MathUtils.lerp(0, mobile ? 1.5 : 5.5, drift),
      THREE.MathUtils.lerp(0, mobile ? 2.2 : 2.6, drift),
      cz - CAM_START - drift * 14,
    );
    const s = THREE.MathUtils.lerp(mobile ? 0.85 : 1.05, 0.9, drift);
    m.scale.setScalar(s);
    if (!reduced) m.rotation.y += dt * 0.08;
  });

  return (
    <mesh ref={mesh}>
      <icosahedronGeometry args={[1.4, mobile ? 28 : 72]} />
      <shaderMaterial ref={mat} vertexShader={blobVert} fragmentShader={blobFrag} uniforms={uniforms} />
    </mesh>
  );
}

/* ── Star tunnel ─────────────────────────────────────────────── */

function Stars({ count }: { count: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const rand = rng(7);
    for (let i = 0; i < count; i++) {
      const r = 3 + rand() * 18;
      const a = rand() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.6;
      pos[i * 3 + 2] = THREE.MathUtils.lerp(CAM_START + 4, CAM_END - 20, rand());
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);

  return (
    <points geometry={geo}>
      <pointsMaterial size={0.035} color="#cfd8ff" sizeAttenuation transparent opacity={0.8} depthWrite={false} />
    </points>
  );
}

/* ── Project light panels ────────────────────────────────────── */

const panelVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

const panelFrag = /* glsl */ `
uniform float uTime;
uniform vec3 uA;
uniform vec3 uB;
varying vec2 vUv;
${snoise3}
void main(){
  float n = snoise(vec3(vUv * 2.2, uTime * 0.15));
  vec3 col = mix(uA, uB, smoothstep(-0.6, 0.8, n + vUv.y - 0.5));
  // Glowing border
  vec2 e = min(vUv, 1.0 - vUv);
  float edge = 1.0 - smoothstep(0.0, 0.015, min(e.x, e.y));
  col = col * 0.85 + edge * 1.6;
  gl_FragColor = vec4(col, 1.0);
}`;

function Panel({ index, colors, mobile, reduced }: { index: number; colors: [string, string] } & Props) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: index * 10 },
      uA: { value: new THREE.Color(colors[0]) },
      uB: { value: new THREE.Color(colors[1]) },
    }),
    [colors, index],
  );
  const side = index % 2 === 0 ? 1 : -1;
  const z = -12 - index * 4.5;

  useFrame((state, dt) => {
    if (!reduced) mat.current!.uniforms.uTime.value += dt;
    const m = ref.current!;
    const t = state.clock.elapsedTime;
    m.position.y = Math.sin(t * 0.6 + index) * 0.15;
    // Panels turn to face the camera as it approaches.
    const dz = THREE.MathUtils.clamp((state.camera.position.z - z) / 8, 0, 1);
    m.rotation.y = side * THREE.MathUtils.lerp(-0.9, -0.2, 1 - dz);
  });

  return (
    <mesh ref={ref} position={[side * (mobile ? 1.1 : 2.1), 0, z]}>
      <planeGeometry args={[mobile ? 1.6 : 2.4, mobile ? 1.1 : 1.6]} />
      <shaderMaterial ref={mat} vertexShader={panelVert} fragmentShader={panelFrag} uniforms={uniforms} side={THREE.DoubleSide} />
    </mesh>
  );
}

/* ── Camera rig: scroll drives the flight ────────────────────── */

function Rig() {
  useFrame((state) => {
    const p = scrollProgress();
    const cam = state.camera;
    const targetZ = THREE.MathUtils.lerp(CAM_START, CAM_END, p);
    cam.position.z = THREE.MathUtils.lerp(cam.position.z, targetZ, 0.08);
    cam.position.x = THREE.MathUtils.lerp(cam.position.x, state.pointer.x * 0.3, 0.05);
    cam.position.y = THREE.MathUtils.lerp(cam.position.y, state.pointer.y * 0.2, 0.05);
    cam.lookAt(cam.position.x * 0.5, cam.position.y * 0.5, cam.position.z - 10);
  });
  return null;
}

export default function BlobScene({ mobile, reduced }: Props) {
  const offset = useMemo(() => new THREE.Vector2(0.0011, 0.0011), []);
  return (
    <Canvas
      camera={{ position: [0, 0, CAM_START], fov: 45, near: 0.1, far: 80 }}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      gl={{ antialias: false, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#05040a"]} />
      <fog attach="fog" args={["#05040a", 8, 30]} />
      <Rig />
      <Blob mobile={mobile} reduced={reduced} />
      <Stars count={mobile ? 1200 : 4000} />
      {site.projects.map((p, i) => (
        <Panel key={p.slug} index={i} colors={p.palette} mobile={mobile} reduced={reduced} />
      ))}
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.55} luminanceSmoothing={0.3} />
        <ChromaticAberration
          offset={mobile ? new THREE.Vector2(0, 0) : offset}
          radialModulation={false}
          modulationOffset={0}
          blendFunction={BlendFunction.NORMAL}
        />
        <Noise opacity={0.05} premultiply />
        <Vignette eskil={false} offset={0.15} darkness={0.85} />
      </EffectComposer>
    </Canvas>
  );
}
