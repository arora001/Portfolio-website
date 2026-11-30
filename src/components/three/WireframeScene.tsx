"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";

type Props = {
  shape?: "knot" | "ico";
  color?: string;
  mobile: boolean;
  reduced: boolean;
};

/** Window-level pointer (the canvas itself is pointer-events: none). */
function useWindowPointer() {
  const p = useRef(new THREE.Vector2());
  useEffect(() => {
    const move = (e: PointerEvent) => {
      p.current.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return p;
}

function Shape({ shape = "knot", color = "#d4ff3a", mobile, reduced }: Props) {
  const group = useRef<THREE.Group>(null);
  const pointer = useWindowPointer();
  const lastScroll = useRef(0);
  const spin = useRef(0);

  useFrame((_, dt) => {
    const g = group.current!;
    // Scroll velocity kicks the spin, then it eases back down.
    const sy = window.scrollY;
    const v = (sy - lastScroll.current) / Math.max(dt, 1e-3);
    lastScroll.current = sy;
    spin.current = THREE.MathUtils.lerp(spin.current, Math.abs(v) * 0.0008, 0.1);
    const base = reduced ? 0 : 0.25;
    g.rotation.x += dt * (base + spin.current) * 0.6;
    g.rotation.y += dt * (base + spin.current);
    // Lean toward the cursor.
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, pointer.current.x * 0.4, 0.05);
    g.position.x = THREE.MathUtils.lerp(g.position.x, pointer.current.x * 0.4, 0.04);
    g.position.y = THREE.MathUtils.lerp(g.position.y, pointer.current.y * 0.3, 0.04);
  });

  return (
    <group ref={group} scale={mobile ? 0.75 : 1}>
      {shape === "knot" ? (
        <>
          <mesh>
            <torusKnotGeometry args={[1.5, 0.42, mobile ? 120 : 220, 16, 2, 3]} />
            <meshBasicMaterial color={color} wireframe />
          </mesh>
          <mesh scale={0.35}>
            <icosahedronGeometry args={[1.4, 1]} />
            <meshBasicMaterial color="#ff3d2e" wireframe />
          </mesh>
        </>
      ) : (
        <mesh>
          <icosahedronGeometry args={[1.8, 2]} />
          <meshBasicMaterial color={color} wireframe />
        </mesh>
      )}
    </group>
  );
}

export default function WireframeScene(props: Props) {
  return (
    <Canvas
      camera={{ position: [0, 0, 6], fov: 45 }}
      dpr={props.mobile ? [1, 1.5] : [1, 2]}
      gl={{ alpha: true, antialias: true }}
      style={{ pointerEvents: "none" }}
    >
      <Shape {...props} />
    </Canvas>
  );
}
