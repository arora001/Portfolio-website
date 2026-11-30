"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { site } from "@/content/site";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";

const PortraitParticles = dynamic(() => import("@/components/three/PortraitParticles"), { ssr: false });

/** Hand-drawn signature, stroked on stroke by stroke. Sits behind the particle portrait. */
function Signature({ reduced }: { reduced: boolean }) {
  return (
    <svg
      viewBox="0 0 1200 500"
      preserveAspectRatio="xMidYMid meet"
      className="absolute left-1/2 top-[12%] h-[62%] w-[min(1200px,110vw)] -translate-x-1/2"
      fill="none"
      aria-hidden
    >
      {site.signature.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          stroke="#8f8f8f"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 0.9 : 0 }}
          animate={{ pathLength: 1, opacity: 0.9 }}
          transition={{
            pathLength: { delay: 1.3 + i * 0.9, duration: i === 0 ? 2.4 : 0.9, ease: [0.65, 0, 0.35, 1] },
            opacity: { delay: 1.3 + i * 0.9, duration: 0.2 },
          }}
        />
      ))}
    </svg>
  );
}

export default function CustomConcept() {
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const sigOpacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
  const textY = useTransform(scrollYProgress, [0, 0.4], [0, -80]);

  return (
    <div className="bg-[#050505] text-[#f2efe9]">
      {/* Tall wrapper: the hero stays pinned while scrolling through it bursts the portrait. */}
      <div ref={wrap} className="relative h-[230svh]">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <motion.div className="absolute inset-0 z-0" style={{ opacity: sigOpacity }}>
            <Signature reduced={reduced} />
          </motion.div>

          <div className="absolute inset-0 z-10">
            <PortraitParticles src={site.portrait} mobile={mobile} reduced={reduced} scrollTarget={wrap} />
          </div>

          <motion.div
            style={{ opacity: textOpacity, y: textY }}
            className="pointer-events-none relative z-20 flex h-full flex-col justify-between px-[var(--gutter)] pb-4 pt-5"
          >
            {/* Meta row */}
            <header className="grid grid-cols-2 gap-4 text-[12px] leading-snug sm:grid-cols-3">
              <div>
                <p className="text-white/45">Currently:</p>
                <p>{site.role}</p>
              </div>
              <div className="hidden sm:block">
                <p className="text-white/45">Based in:</p>
                <p>{site.location}</p>
              </div>
              <nav className="pointer-events-auto justify-self-end text-right">
                <p className="text-white/45">Navigation:</p>
                <p className="space-x-1">
                  <a href="#work" className="hover:underline">Work</a>,
                  <a href="#work" className="hover:underline">About</a>,
                  <a href={`mailto:${site.email}`} className="hover:underline">Contact</a>
                </p>
              </nav>
            </header>

            <div>
              <div className="mb-2 flex items-end justify-between gap-6">
                <p className="max-w-[22rem] text-[12px] leading-snug text-white/70">{site.tagline}</p>
                <a
                  href="#work"
                  data-cursor="scroll"
                  className="pointer-events-auto shrink-0 rounded-full border border-white/25 bg-white/5 px-4 py-2 text-[12px] backdrop-blur transition-colors hover:bg-white hover:text-black"
                >
                  Explore the work ↓
                </a>
              </div>
              <motion.h1
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduced ? 0 : 0.6, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                className="whitespace-nowrap font-serif text-[clamp(3.5rem,15.5vw,17rem)] italic leading-[0.82] tracking-tight"
              >
                {site.name}
              </motion.h1>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Landing spot after the burst; the work section comes in a later step. */}
      <section id="work" className="flex min-h-[70svh] items-center justify-center px-[var(--gutter)] pb-24">
        <p className="text-center font-serif text-3xl italic text-white/50 sm:text-5xl">The work goes here next.</p>
      </section>
    </div>
  );
}
