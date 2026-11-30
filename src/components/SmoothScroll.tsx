"use client";

import { ReactLenis } from "lenis/react";
import { useReducedMotion } from "framer-motion";

/** Site-wide smooth scrolling. Falls back to native scroll for reduced-motion users. */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <ReactLenis root options={{ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true }}>
      {children}
    </ReactLenis>
  );
}
