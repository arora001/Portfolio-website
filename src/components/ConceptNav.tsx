"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const concepts = [
  { href: "/concepts/void", label: "Void" },
  { href: "/concepts/grid", label: "Grid" },
  { href: "/concepts/orbit", label: "Orbit" },
  { href: "/concepts/custom", label: "Custom" },
];

/** Floating switcher so the concepts can be compared quickly. Exploration-only. */
export default function ConceptNav() {
  const path = usePathname();
  return (
    <nav className="fixed bottom-4 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-black/60 p-1 font-mono text-[11px] uppercase tracking-widest backdrop-blur-md">
      <Link href="/" className="rounded-full px-3 py-2 text-white/50 hover:text-white">
        ←
      </Link>
      {concepts.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          className={`rounded-full px-3 py-2 transition-colors ${
            path === c.href ? "bg-white text-black" : "text-white/70 hover:text-white"
          }`}
        >
          {c.label}
        </Link>
      ))}
    </nav>
  );
}
