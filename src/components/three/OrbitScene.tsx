"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { rng } from "./rng";

export type Planet = { id: string; label: string; color: string; shape: "ico" | "torus" | "box" | "ringed" };

type Props = {
  planets: Planet[];
  mobile: boolean;
  reduced: boolean;
  /** Planet currently hovered (from the canvas or its DOM label). */
  hoverId: string | null;
  onHover: (id: string | null) => void;
  /** Planet the camera is diving into, owned by the parent. */
  diveId: string | null;
  onDive: (id: string) => void;
  /** DOM label buttons; the scene positions them over their planets every frame. */
  labels: React.RefObject<Record<string, HTMLElement | null>>;
};

/* ── Particle galaxy with cursor repulsion ───────────────────── */

const galaxyVert = /* glsl */ `
uniform float uTime;
uniform vec3 uMouse;
uniform float uPixelRatio;
attribute float aSize;
attribute vec3 aColor;
varying vec3 vColor;
void main(){
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec2 d = world.xy - uMouse.xy;
  float dist = length(d);
  float force = smoothstep(1.6, 0.0, dist);
  world.xy += normalize(d + 1e-4) * force * 0.9;
  world.z += force * 0.6;
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio * (18.0 / -mv.z) * (1.0 + force * 1.5);
  vColor = aColor * (1.0 + force * 2.0);
}`;

const galaxyFrag = /* glsl */ `
varying vec3 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a);
}`;

function Galaxy({ count, reduced }: { count: number; reduced: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const { geo, uniforms } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const inner = new THREE.Color("#ff7ae0");
    const mid = new THREE.Color("#5a8cff");
    const outer = new THREE.Color("#c6ff3a");
    const c = new THREE.Color();
    const arms = 4;
    const rand = rng(42);
    for (let i = 0; i < count; i++) {
      const r = Math.pow(rand(), 1.6) * 7.5;
      const arm = ((i % arms) / arms) * Math.PI * 2;
      const twist = r * 0.55;
      const spread = 0.35 + r * 0.06;
      const a = arm + twist;
      pos[i * 3] = Math.cos(a) * r + (rand() - 0.5) * spread * 2;
      pos[i * 3 + 1] = Math.sin(a) * r + (rand() - 0.5) * spread * 2;
      pos[i * 3 + 2] = (rand() - 0.5) * 0.6 * (1 - r / 8);
      const t = r / 7.5;
      c.copy(inner).lerp(mid, Math.min(t * 1.8, 1));
      if (t > 0.55) c.lerp(outer, (t - 0.55) / 0.45);
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = 0.5 + rand() * 1.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    return {
      geo: g,
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector3(99, 99, 0) },
        uPixelRatio: { value: 1 },
      },
    };
  }, [count]);

  const mat = useRef<THREE.ShaderMaterial>(null);

  useFrame((state, dt) => {
    const u = mat.current!.uniforms;
    u.uPixelRatio.value = state.viewport.dpr;
    state.raycaster.setFromCamera(state.pointer, state.camera);
    if (state.raycaster.ray.intersectPlane(plane, hit)) u.uMouse.value.lerp(hit, 0.15);
    if (!reduced) ref.current!.rotation.z += dt * 0.03;
  });

  return (
    <points ref={ref} geometry={geo}>
      <shaderMaterial
        ref={mat}
        vertexShader={galaxyVert}
        fragmentShader={galaxyFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ── Planets ─────────────────────────────────────────────────── */

type Groups = React.RefObject<Map<string, THREE.Group>>;

function PlanetMesh({
  planet,
  index,
  total,
  mobile,
  reduced,
  hovered,
  frozen,
  groups,
  onHover,
  onDive,
}: {
  planet: Planet;
  index: number;
  total: number;
  mobile: boolean;
  reduced: boolean;
  hovered: boolean;
  frozen: boolean;
  groups: Groups;
  onHover: (id: string | null) => void;
  onDive: (id: string) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const radius = (mobile ? 1.6 : 2.6) + index * (mobile ? 0.55 : 0.95);
  const speed = 0.1; // shared speed keeps the planets evenly spaced
  const angle = useRef((index / total) * Math.PI * 2);
  const scaleTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    if (!reduced && !frozen && !hovered) angle.current += dt * speed;
    const g = ref.current!;
    const a = angle.current;
    g.position.set(Math.cos(a) * radius, Math.sin(a) * radius * 0.55, Math.sin(a) * 1.2);
    g.scale.lerp(scaleTarget.setScalar(hovered ? 1.35 : 1), 0.15);
    if (!reduced && body.current) {
      body.current.rotation.x += dt * 0.6;
      body.current.rotation.y += dt * 0.9;
    }
  });

  const mat = (
    <meshStandardMaterial
      color={planet.color}
      emissive={planet.color}
      emissiveIntensity={hovered ? 1.6 : 0.6}
      roughness={0.35}
      metalness={0.2}
    />
  );
  const size = mobile ? 0.28 : 0.4;

  return (
    <group
      ref={(g) => {
        ref.current = g;
        if (g) groups.current.set(planet.id, g);
        else groups.current.delete(planet.id);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onHover(planet.id);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onDive(planet.id);
      }}
    >
      {planet.shape === "ico" && (
        <mesh ref={body}>
          <icosahedronGeometry args={[size, 0]} />
          {mat}
        </mesh>
      )}
      {planet.shape === "torus" && (
        <mesh ref={body}>
          <torusGeometry args={[size * 0.8, size * 0.32, 20, 48]} />
          {mat}
        </mesh>
      )}
      {planet.shape === "box" && (
        <RoundedBox ref={body} args={[size * 1.3, size * 1.3, size * 1.3]} radius={size * 0.25} smoothness={4}>
          {mat}
        </RoundedBox>
      )}
      {planet.shape === "ringed" && (
        <group>
          <mesh ref={body}>
            <sphereGeometry args={[size * 0.85, 32, 32]} />
            {mat}
          </mesh>
          <mesh rotation={[Math.PI / 2.4, 0, 0]}>
            <ringGeometry args={[size * 1.2, size * 1.6, 64]} />
            <meshBasicMaterial color={planet.color} side={THREE.DoubleSide} transparent opacity={0.6} />
          </mesh>
        </group>
      )}
      {/* Bigger transparent hit area so small, moving planets are easy to click */}
      <mesh>
        <sphereGeometry args={[size * 1.8, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ── Keeps the DOM label buttons glued under their planets ──── */

function LabelSync({ groups, labels, mobile }: { groups: Groups; labels: Props["labels"]; mobile: boolean }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const below = mobile ? 0.6 : 0.85;
  useFrame((state) => {
    for (const [id, g] of groups.current) {
      const el = labels.current[id];
      if (!el) continue;
      g.getWorldPosition(v);
      v.setY(v.y - below * g.scale.y);
      v.project(state.camera);
      const x = (v.x * 0.5 + 0.5) * state.size.width;
      const y = (-v.y * 0.5 + 0.5) * state.size.height;
      el.style.setProperty("transform", `translate(${x}px, ${y}px) translate(-50%, 0)`);
      el.style.setProperty("opacity", v.z < 1 ? "1" : "0");
    }
  });
  return null;
}

/* ── Camera that can dive into a planet ──────────────────────── */

function CameraRig({ groups, diveId, mobile }: { groups: Groups; diveId: string | null; mobile: boolean }) {
  const home = useMemo(() => new THREE.Vector3(0, -1.2, mobile ? 14 : 11), [mobile]);
  const look = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const origin = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const cam = state.camera;
    const g = diveId ? groups.current.get(diveId) : undefined;
    if (g) {
      g.getWorldPosition(target);
      desired.set(target.x, target.y, target.z + 1.6);
      cam.position.lerp(desired, 0.07);
      look.lerp(target, 0.1);
    } else {
      desired.set(home.x + state.pointer.x * 0.8, home.y + state.pointer.y * 0.5, home.z);
      cam.position.lerp(desired, 0.05);
      look.lerp(origin, 0.08);
    }
    cam.lookAt(look);
  });
  return null;
}

export default function OrbitScene({ planets, mobile, reduced, hoverId, onHover, diveId, onDive, labels }: Props) {
  const groups = useRef(new Map<string, THREE.Group>());

  return (
    <Canvas
      camera={{ position: [0, -1.2, mobile ? 14 : 11], fov: 45 }}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      gl={{ antialias: false }}
      onPointerMissed={() => onHover(null)}
    >
      <color attach="background" args={["#06050c"]} />
      <ambientLight intensity={0.35} />
      <pointLight position={[0, 0, 0.5]} intensity={40} color="#ffd1f5" distance={20} />
      {/* Core star */}
      <mesh>
        <sphereGeometry args={[0.35, 32, 32]} />
        <meshBasicMaterial color={[4, 2.6, 3.6]} toneMapped={false} />
      </mesh>
      <Galaxy count={mobile ? 3500 : 9000} reduced={reduced} />
      {planets.map((p, i) => (
        <PlanetMesh
          key={p.id}
          planet={p}
          index={i}
          total={planets.length}
          mobile={mobile}
          reduced={reduced}
          hovered={hoverId === p.id}
          frozen={diveId === p.id}
          groups={groups}
          onHover={onHover}
          onDive={onDive}
        />
      ))}
      <LabelSync groups={groups} labels={labels} mobile={mobile} />
      <CameraRig groups={groups} diveId={diveId} mobile={mobile} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={1.2} luminanceThreshold={0.35} luminanceSmoothing={0.2} />
      </EffectComposer>
    </Canvas>
  );
}
