"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FreelanceClient } from "@/content/site";
import {
  drawClientBackCard,
  drawClientFrontCard,
  drawSatelliteIndexCard,
} from "./clientArtwork";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";

export type ClientsOrbitSphereProps = {
  clients: FreelanceClient[];
  activeIndex: number;
  locked: boolean;
  paused: boolean;
  onSelectClient: (index: number) => void;
  onFrontIndexChange?: (index: number) => void;
};

/** Build a procedural high-contrast studio reflection texture for the liquid-chrome sphere (zero network dependencies). */
function createStudioEnvTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Dark obsidian studio vault
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#121521");
  bg.addColorStop(0.45, "#05060a");
  bg.addColorStop(0.52, "#191c2b");
  bg.addColorStop(1, "#030306");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Overhead bright key softbox strips
  const drawSoftbox = (
    x: number,
    y: number,
    sw: number,
    sh: number,
    inner: string,
    outer: string,
  ) => {
    const g = ctx.createRadialGradient(
      x + sw * 0.5,
      y + sh * 0.5,
      4,
      x + sw * 0.5,
      y + sh * 0.5,
      Math.max(sw, sh) * 0.65,
    );
    g.addColorStop(0, inner);
    g.addColorStop(0.45, outer);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, sw, sh);

    ctx.fillStyle = inner;
    ctx.fillRect(x + sw * 0.16, y + sh * 0.25, sw * 0.68, sh * 0.5);
  };

  // Sharp overhead white studio ribs (produces crisp specular bands on mirror sphere)
  drawSoftbox(110, 32, 260, 74, "#ffffff", "rgba(255,255,255,0.65)");
  drawSoftbox(560, 44, 310, 68, "#ffffff", "rgba(220,242,255,0.6)");
  drawSoftbox(390, 120, 180, 42, "#eef8ff", "rgba(180,230,255,0.4)");

  // Subtle horizon studio tubes in cyan & violet for depth
  drawSoftbox(30, 210, 210, 56, "#9ef6ff", "rgba(0,224,255,0.35)");
  drawSoftbox(760, 200, 220, 58, "#d4bfff", "rgba(124,92,255,0.35)");

  // Lower bounce reflection strip
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(0, 360, w, 12);
  ctx.fillStyle = "rgba(0,224,255,0.12)";
  ctx.fillRect(0, 420, w, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeClientTextureSet(client: FreelanceClient) {
  const frontCanvas = document.createElement("canvas");
  frontCanvas.width = 640;
  frontCanvas.height = 640;
  const fCtx = frontCanvas.getContext("2d")!;
  drawClientFrontCard(fCtx, client, 640);
  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = 4;
  frontTex.needsUpdate = true;

  const backCanvas = document.createElement("canvas");
  backCanvas.width = 640;
  backCanvas.height = 640;
  const bCtx = backCanvas.getContext("2d")!;
  drawClientBackCard(bCtx, client, 640);
  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 4;
  backTex.needsUpdate = true;

  const satCanvas = document.createElement("canvas");
  satCanvas.width = 256;
  satCanvas.height = 256;
  const sCtx = satCanvas.getContext("2d")!;
  drawSatelliteIndexCard(sCtx, client.index, client.palette[0], client.palette[1], 256);
  const satTex = new THREE.CanvasTexture(satCanvas);
  satTex.colorSpace = THREE.SRGBColorSpace;
  satTex.anisotropy = 4;
  satTex.needsUpdate = true;

  return { frontTex, backTex, satTex };
}

/** Smooth shortest signed angular delta between two angles in [-PI, PI]. */
function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

const rimVertexShader = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const rimFragmentShader = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.8);
    vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * vNormalDir.y);
    gl_FragColor = vec4(col * fresnel * 1.15, fresnel * 0.55);
  }
`;

function OrbitScene({
  clients,
  activeIndex,
  locked,
  paused,
  onSelectClient,
  onFrontIndexChange,
  dragOffsetRef,
  draggingRef,
  didDragRef,
  mobile,
  reduced,
}: ClientsOrbitSphereProps & {
  dragOffsetRef: React.MutableRefObject<{ yaw: number; pitch: number }>;
  draggingRef: React.MutableRefObject<boolean>;
  didDragRef: React.MutableRefObject<boolean>;
  mobile: boolean;
  reduced: boolean;
}) {
  const { gl } = useThree();
  const count = Math.max(clients.length, 1);

  const rigRef = useRef<THREE.Group>(null);
  const sphereRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const squareRefs = useRef<(THREE.Group | null)[]>([]);
  const satRefs = useRef<(THREE.Group | null)[]>([]);
  const hoveredRef = useRef<number | null>(null);
  const orbitPhaseRef = useRef(0);
  const selfSpinRef = useRef(0);
  const frontTrackerRef = useRef(activeIndex);
  const smoothColorA = useRef(new THREE.Color(clients[0]?.palette[0] ?? "#00e0ff"));
  const smoothColorB = useRef(new THREE.Color(clients[0]?.palette[1] ?? "#7c5cff"));
  const rimLightRef = useRef<THREE.PointLight>(null);

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Studio PMREM environment map (attached declaratively + disposed cleanly on unmount)
  const envTarget = useMemo(() => {
    const rawTex = createStudioEnvTexture();
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromEquirectangular(rawTex);
    rawTex.dispose();
    pmrem.dispose();
    return rt;
  }, [gl]);

  useEffect(() => () => envTarget.dispose(), [envTarget]);

  // Client 2D CanvasTextures (front mockup, obsidian index back, satellite [01] cube)
  const textures = useMemo(() => {
    return clients.map((client) => makeClientTextureSet(client));
  }, [clients]);

  useEffect(() => {
    return () => {
      textures.forEach((t) => {
        t.frontTex.dispose();
        t.backTex.dispose();
        t.satTex.dispose();
      });
    };
  }, [textures]);

  // Rim shader material synced smoothly with active client colors
  const rimMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: rimVertexShader,
      fragmentShader: rimFragmentShader,
      uniforms: {
        uColorA: { value: new THREE.Color(clients[0]?.palette[0] ?? "#00e0ff") },
        uColorB: { value: new THREE.Color(clients[0]?.palette[1] ?? "#7c5cff") },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [clients]);

  useEffect(() => () => rimMaterial.dispose(), [rimMaterial]);

  // Micro orbital star particles for spatial depth
  const dustGeo = useMemo(() => {
    const n = mobile ? 90 : 160;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 7) * 0.13;
      const r = 1.85 + ((i * 37) % 100) * 0.022;
      const y = (((i * 53) % 100) / 100 - 0.5) * 1.6;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [mobile]);

  useEffect(() => () => dustGeo.dispose(), [dustGeo]);

  // Keep cursor pointer feedback synced with 3D hover
  useEffect(() => {
    document.body.style.cursor = hoveredIdx !== null ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hoveredIdx]);

  const sphereRadius = mobile ? 0.92 : 1.12;
  const orbitRX = mobile ? 2.15 : 2.68;
  const orbitRZ = mobile ? 1.75 : 2.18;
  const cardSize = mobile ? 1.02 : 1.24;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const activeClient = clients[hoveredRef.current ?? activeIndex] ?? clients[0];

    // Target colors smoothly track hovered or active client
    if (activeClient) {
      const targetA = new THREE.Color(activeClient.palette[0]);
      const targetB = new THREE.Color(activeClient.palette[1]);
      smoothColorA.current.lerp(targetA, 1 - Math.exp(-dt * 4.5));
      smoothColorB.current.lerp(targetB, 1 - Math.exp(-dt * 4.5));
      rimMaterial.uniforms.uColorA.value.copy(smoothColorA.current);
      rimMaterial.uniforms.uColorB.value.copy(smoothColorB.current);
      if (rimLightRef.current) {
        rimLightRef.current.color.copy(smoothColorB.current);
      }
    }

    // Advance revolution angle (when locked, smoothly bring activeIndex to front +Z at PI/2)
    if (locked && activeClient) {
      const targetOrbitPhase = Math.PI * 0.5 - (activeIndex / count) * Math.PI * 2;
      const diff = shortestAngleDiff(orbitPhaseRef.current, targetOrbitPhase);
      orbitPhaseRef.current += diff * (1 - Math.exp(-dt * 5.0));
    } else if (!paused && !reduced) {
      const speed = hoveredRef.current !== null ? 0.08 : 0.34;
      orbitPhaseRef.current += dt * speed;
    }

    if (!paused && !reduced) {
      selfSpinRef.current += dt * 0.62;
    }

    // Gentle rig tilt from pointer drag or ambient sway
    if (rigRef.current) {
      const swayPitch = reduced ? 0.16 : 0.16 + Math.sin(state.clock.elapsedTime * 0.35) * 0.04;
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        swayPitch + dragOffsetRef.current.pitch,
        1 - Math.exp(-dt * 6),
      );
      rigRef.current.rotation.y = THREE.MathUtils.lerp(
        rigRef.current.rotation.y,
        dragOffsetRef.current.yaw,
        1 - Math.exp(-dt * 6),
      );
      if (!draggingRef.current && !locked) {
        dragOffsetRef.current.yaw *= Math.exp(-dt * 1.4);
        dragOffsetRef.current.pitch *= Math.exp(-dt * 1.4);
      }
    }

    // Rotate central chrome sphere & gimbal rings
    if (sphereRef.current && !reduced) {
      sphereRef.current.rotation.y += dt * 0.16;
      sphereRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.4) * 0.08;
    }
    if (ring1Ref.current && !reduced) {
      ring1Ref.current.rotation.z += dt * 0.18;
    }
    if (ring2Ref.current && !reduced) {
      ring2Ref.current.rotation.z -= dt * 0.14;
      ring2Ref.current.rotation.x = Math.PI * 0.38 + Math.sin(state.clock.elapsedTime * 0.3) * 0.1;
    }

    // Revolution + self-rotation for each client square & satellite index square
    let frontIdx = 0;
    let bestZ = -Infinity;

    for (let i = 0; i < count; i++) {
      const sq = squareRefs.current[i];
      const sat = satRefs.current[i];
      const baseOffset = (i / count) * Math.PI * 2;
      const theta = orbitPhaseRef.current + baseOffset;

      const ox = Math.cos(theta) * orbitRX;
      const oz = Math.sin(theta) * orbitRZ;
      const oy = Math.sin(theta + 0.5) * (mobile ? 0.34 : 0.44);

      if (oz > bestZ) {
        bestZ = oz;
        frontIdx = i;
      }

      const isFocus = (locked && i === activeIndex) || hoveredRef.current === i;
      const targetScale = isFocus ? 1.14 : 0.94 + clampZScale(oz, orbitRZ) * 0.12;

      if (sq) {
        sq.position.set(ox, oy, oz);
        sq.scale.setScalar(THREE.MathUtils.lerp(sq.scale.x, targetScale, 1 - Math.exp(-dt * 7)));

        if (locked && i === activeIndex) {
          // Turn cleanly face-on to the camera with tiny breathing float
          const targetRotY = -dragOffsetRef.current.yaw;
          sq.rotation.y += shortestAngleDiff(sq.rotation.y, targetRotY) * (1 - Math.exp(-dt * 6.5));
          sq.rotation.x = THREE.MathUtils.lerp(
            sq.rotation.x,
            -0.12 + Math.sin(state.clock.elapsedTime * 1.4) * 0.04,
            1 - Math.exp(-dt * 6),
          );
          sq.rotation.z = THREE.MathUtils.lerp(sq.rotation.z, 0, 1 - Math.exp(-dt * 6));
        } else {
          // Continuous 3D self-rotation while revolving around the chrome sphere
          const targetRotY =
            Math.PI * 0.5 - theta + selfSpinRef.current * 0.85 + i * 0.9;
          const targetRotX = reduced ? 0 : Math.sin(selfSpinRef.current * 0.7 + i * 2.1) * 0.18;
          const targetRotZ = reduced ? 0 : Math.cos(selfSpinRef.current * 0.5 + i * 1.4) * 0.08;
          sq.rotation.y += shortestAngleDiff(sq.rotation.y, targetRotY) * (1 - Math.exp(-dt * 5.5));
          sq.rotation.x = THREE.MathUtils.lerp(sq.rotation.x, targetRotX, 1 - Math.exp(-dt * 5.5));
          sq.rotation.z = THREE.MathUtils.lerp(sq.rotation.z, targetRotZ, 1 - Math.exp(-dt * 5.5));
        }
      }

      // Satellite beveled [01]/[02]/[03] index square orbiting on inner tilted epicycle
      if (sat) {
        const satTheta = theta + Math.PI / count;
        const satR = sphereRadius * 1.46;
        sat.position.set(
          Math.cos(satTheta) * satR,
          Math.cos(satTheta * 2 + i) * 0.62,
          Math.sin(satTheta) * satR,
        );
        if (!reduced && !paused) {
          sat.rotation.y += dt * (0.9 + i * 0.15);
          sat.rotation.x += dt * 0.55;
        }
      }
    }

    if (!locked && onFrontIndexChange && frontIdx !== frontTrackerRef.current) {
      frontTrackerRef.current = frontIdx;
      onFrontIndexChange(frontIdx);
    }
  });

  const handleOver = (e: ThreeEvent<PointerEvent>, idx: number) => {
    e.stopPropagation();
    hoveredRef.current = idx;
    setHoveredIdx(idx);
  };

  const handleOut = () => {
    hoveredRef.current = null;
    setHoveredIdx(null);
  };

  const handleSquareClick = (e: ThreeEvent<MouseEvent>, idx: number) => {
    e.stopPropagation();
    if (!didDragRef.current) onSelectClient(idx);
  };

  return (
    <>
      <primitive object={envTarget.texture} attach="environment" />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 5]} intensity={1.8} color="#ffffff" />
      <directionalLight position={[-5, -2, 3]} intensity={0.85} color="#a4d8ff" />
      <pointLight
        ref={rimLightRef}
        position={[0, 1.5, 2.2]}
        intensity={3.5}
        distance={8}
        color={clients[activeIndex]?.palette[1] ?? "#00e0ff"}
      />

      <group ref={rigRef}>
        {/* Central Shiny Liquid-Chrome Sphere */}
        <mesh ref={sphereRef}>
          <sphereGeometry args={[sphereRadius, 80, 80]} />
          <meshPhysicalMaterial
            color="#f2f6ff"
            metalness={1}
            roughness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.025}
            iridescence={0.85}
            iridescenceIOR={1.45}
            envMapIntensity={2.3}
          />
        </mesh>

        {/* Active-Client Fresnel Halo */}
        <mesh material={rimMaterial}>
          <sphereGeometry args={[sphereRadius * 1.035, 64, 64]} />
        </mesh>

        {/* Machined Orbital Gimbal Rings */}
        <mesh ref={ring1Ref} rotation={[Math.PI * 0.48, 0.12, 0]}>
          <torusGeometry args={[orbitRX * 0.9, 0.01, 16, 120]} />
          <meshStandardMaterial color="#cfd8ea" metalness={0.95} roughness={0.12} envMapIntensity={1.6} />
        </mesh>
        <mesh ref={ring2Ref} rotation={[Math.PI * 0.38, -0.32, 0.4]}>
          <torusGeometry args={[sphereRadius * 1.48, 0.009, 16, 96]} />
          <meshStandardMaterial color="#9fb8d8" metalness={0.9} roughness={0.18} envMapIntensity={1.4} />
        </mesh>

        {/* Ambient orbital star points */}
        <points geometry={dustGeo}>
          <pointsMaterial size={0.028} color="#d6e7ff" transparent opacity={0.42} sizeAttenuation />
        </points>

        {/* Revolving + Self-Rotating Client Mockup Squares & Index Satellites */}
        {clients.map((client, i) => {
          const tex = textures[i];
          const [primary, accent] = client.palette;
          return (
            <group key={client.id}>
              <group
                ref={(el) => {
                  squareRefs.current[i] = el;
                }}
                onPointerOver={(e) => handleOver(e, i)}
                onPointerOut={handleOut}
                onClick={(e) => handleSquareClick(e, i)}
              >
                {/* Brushed Chrome Bevel Frame */}
                <mesh>
                  <boxGeometry args={[cardSize + 0.055, cardSize + 0.055, 0.042]} />
                  <meshStandardMaterial
                    color="#d8e0ef"
                    metalness={0.96}
                    roughness={0.14}
                    envMapIntensity={1.9}
                  />
                </mesh>

                {/* Thin luminous accent rim on the square perimeter when active or hovered */}
                <mesh>
                  <boxGeometry args={[cardSize + 0.068, cardSize + 0.068, 0.022]} />
                  <meshBasicMaterial
                    color={hoveredIdx === i || activeIndex === i ? accent : primary}
                    transparent
                    opacity={hoveredIdx === i || (locked && activeIndex === i) ? 0.72 : 0.18}
                  />
                </mesh>

                {/* Front Face: Coded HTML Mockup Artwork */}
                <mesh position={[0, 0, 0.023]}>
                  <planeGeometry args={[cardSize, cardSize]} />
                  <meshStandardMaterial
                    map={tex?.frontTex}
                    emissiveMap={tex?.frontTex}
                    emissive="#ffffff"
                    emissiveIntensity={0.68}
                    roughness={0.22}
                    metalness={0.08}
                  />
                </mesh>

                {/* Back Face: Sculptural Index Monogram */}
                <mesh position={[0, 0, -0.023]} rotation={[0, Math.PI, 0]}>
                  <planeGeometry args={[cardSize, cardSize]} />
                  <meshStandardMaterial
                    map={tex?.backTex}
                    emissiveMap={tex?.backTex}
                    emissive="#ffffff"
                    emissiveIntensity={0.7}
                    roughness={0.24}
                    metalness={0.15}
                  />
                </mesh>
              </group>

              {/* Inner Orbiting Beveled Index Satellite Square [01] / [02] / [03] */}
              <group
                ref={(el) => {
                  satRefs.current[i] = el;
                }}
                onPointerOver={(e) => handleOver(e, i)}
                onPointerOut={handleOut}
                onClick={(e) => handleSquareClick(e, i)}
              >
                <mesh>
                  <boxGeometry args={[0.34, 0.34, 0.04]} />
                  <meshStandardMaterial
                    color="#cfd8ec"
                    metalness={0.95}
                    roughness={0.12}
                    envMapIntensity={1.8}
                  />
                </mesh>
                <mesh position={[0, 0, 0.022]}>
                  <planeGeometry args={[0.3, 0.3]} />
                  <meshBasicMaterial map={tex?.satTex} />
                </mesh>
                <mesh position={[0, 0, -0.022]} rotation={[0, Math.PI, 0]}>
                  <planeGeometry args={[0.3, 0.3]} />
                  <meshBasicMaterial map={tex?.satTex} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
    </>
  );
}

function clampZScale(z: number, maxZ: number): number {
  return Math.max(0, Math.min(1, (z + maxZ) / (2 * Math.max(maxZ, 0.001))));
}

export default function ClientsOrbitSphere(props: ClientsOrbitSphereProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();
  const [inView, setInView] = useState(true);

  const draggingRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; yaw: number; pitch: number }>({
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
  });
  const dragOffsetRef = useRef({ yaw: 0, pitch: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    didDragRef.current = false;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: dragOffsetRef.current.yaw,
      pitch: dragOffsetRef.current.pitch,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (dx * dx + dy * dy > 36) didDragRef.current = true;
    dragOffsetRef.current.yaw = THREE.MathUtils.clamp(dragStartRef.current.yaw + dx * 0.008, -1.2, 1.2);
    dragOffsetRef.current.pitch = THREE.MathUtils.clamp(dragStartRef.current.pitch + dy * 0.006, -0.55, 0.55);
  };

  const endDrag = () => {
    draggingRef.current = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      className="relative h-full w-full touch-pan-y select-none"
    >
      <Canvas
        dpr={[1, 2]}
        frameloop={inView ? "always" : "demand"}
        camera={{ position: [0, 0.28, mobile ? 7.2 : 6.15], fov: mobile ? 44 : 40 }}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
      >
        <OrbitScene
          {...props}
          dragOffsetRef={dragOffsetRef}
          draggingRef={draggingRef}
          didDragRef={didDragRef}
          mobile={mobile}
          reduced={reduced}
        />
      </Canvas>
    </div>
  );
}
