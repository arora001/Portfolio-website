"use client";

import { useSyncExternalStore } from "react";

/** SSR-safe media query hook (returns `fallback` on the server). */
export function useMedia(query: string, fallback = false) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

export const useIsMobile = () => useMedia("(max-width: 768px)");
export const useReducedMotionPref = () => useMedia("(prefers-reduced-motion: reduce)");
