"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { site } from "@/content/site";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";

const PortraitParticles = dynamic(() => import("@/components/three/PortraitParticles"), { ssr: false });

/*
 * ════════════════════════════════════════════════════════════════════════════
 * ANIMATION TIMINGS & BEHAVIOR CONTROLS
 * Adjust these values to fine-tune the transition feel.
 * ════════════════════════════════════════════════════════════════════════════
 */

/** Duration (seconds) of the opening monogram "A" stroke drawing on black. */
const INTRO_DRAW_DURATION = 0.65;

/** Duration (seconds) for the black overlay screen to smoothly dissolve. */
const OVERLAY_FADE_DURATION = 0.45;

/**
 * Delay (seconds) after the overlay begins fading before the background
 * signature starts drawing behind the portrait.
 */
const SIG_START = 0.12;

/** Pause (seconds) between successive pen strokes (simulates pen lift). */
const SIG_STROKE_GAP = 0.018;

/**
 * Speed divisor for signature strokes (path length / factor = stroke duration).
 * Higher = faster pen speed; Lower = slower, deliberate pen strokes.
 */
const SIG_SPEED_FACTOR = 460;

/**
 * If true, the intro "A" stroke is carried over into the hero:
 * Stroke 0 starts fully visible in the background, and the pen continues
 * writing the remaining letters ("r s h", "r o r a", flourish).
 * If false, the entire signature writes from stroke 0 behind the portrait.
 */
const CARRY_INTRO_STROKE = false;

/**
 * Delay (seconds) after the overlay begins fading before the large name
 * "Arsh Arora" rises up into position.
 */
const NAME_DELAY = 0.45;

/** Stroke durations based on path string length. */
const sigDurations = site.signature.map((d) =>
  Math.min(Math.max(d.length / SIG_SPEED_FACTOR, 0.1), 0.45),
);

/** Relative start delay for each stroke so they follow one another like a real pen. */
const sigDelays = site.signature.reduce<number[]>((acc, _, i) => {
  if (i === 0) {
    return [SIG_START];
  }
  const prevDelay = acc[i - 1];
  const prevDuration = CARRY_INTRO_STROKE && i === 1 ? 0 : sigDurations[i - 1];
  return [...acc, prevDelay + prevDuration + SIG_STROKE_GAP];
}, []);

/** Opening mark: the first stroke of the signature, drawn alone on black before the portrait arrives. */
function IntroMark({ isRevealed }: { isRevealed: boolean }) {
  return (
    <motion.div
      aria-hidden
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#050505]"
      initial={{ opacity: 1 }}
      animate={isRevealed ? { opacity: 0, transitionEnd: { display: "none" } } : { opacity: 1 }}
      transition={{ duration: OVERLAY_FADE_DURATION, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <motion.svg
        viewBox="135 50 290 540"
        className="h-16 w-auto"
        fill="none"
        animate={isRevealed ? { scale: 0.88, opacity: 0 } : { scale: 1, opacity: 1 }}
        transition={{ duration: OVERLAY_FADE_DURATION * 0.75, ease: "easeOut" }}
      >
        <motion.path
          d={site.signature[0]}
          stroke="#ffffff"
          strokeWidth={5.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.08, duration: INTRO_DRAW_DURATION, ease: [0.65, 0, 0.35, 1] }}
        />
      </motion.svg>
    </motion.div>
  );
}

/** Hand-drawn signature, stroked on stroke by stroke. Sits behind the particle portrait. */
function Signature({ ready, reduced }: { ready: boolean; reduced: boolean }) {
  return (
    <svg
      viewBox={site.signatureViewBox}
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute left-1/2 top-[9%] h-[60%] w-[min(1300px,110vw)] -translate-x-1/2 drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]"
      fill="none"
      aria-hidden
    >
      {site.signature.map((d, i) => {
        const isCarried = CARRY_INTRO_STROKE && i === 0;
        const delay = sigDelays[i];
        const duration = sigDurations[i];

        return (
          <motion.path
            key={i}
            d={d}
            stroke="#ffffff"
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            initial={{
              pathLength: reduced || isCarried ? 1 : 0,
              opacity: reduced || isCarried ? 0.95 : 0,
            }}
            animate={
              ready
                ? { pathLength: 1, opacity: 0.95 }
                : { pathLength: reduced || isCarried ? 1 : 0, opacity: reduced || isCarried ? 0.95 : 0 }
            }
            transition={{
              pathLength: isCarried
                ? { duration: 0 }
                : { delay, duration, ease: [0.45, 0, 0.25, 1] },
              opacity: isCarried
                ? { duration: OVERLAY_FADE_DURATION }
                : { delay, duration: 0.12, ease: "easeOut" },
            }}
          />
        );
      })}
    </svg>
  );
}

const navLinks = [
  { label: "Work", href: "#work" },
  { label: "About", href: "#work" },
  { label: "Contact", href: `mailto:${site.email}` },
];

export default function CustomConcept() {
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const sigOpacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
  const textY = useTransform(scrollYProgress, [0, 0.4], [0, -80]);

  const [photoReady, setPhotoReady] = useState(false);
  const [minTimePassed, setMinTimePassed] = useState(false);

  // Guarantee the opening monogram finishes drawing before we reveal the hero
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinTimePassed(true);
    }, (INTRO_DRAW_DURATION + 0.15) * 1000);
    return () => clearTimeout(timer);
  }, []);

  // Safety fallback in case image load takes longer than usual or WebGL stalls
  useEffect(() => {
    const fallback = setTimeout(() => {
      setPhotoReady(true);
    }, 2500);
    return () => clearTimeout(fallback);
  }, []);

  const handlePhotoReady = useCallback(() => {
    setPhotoReady(true);
  }, []);

  const isRevealed = reduced || (photoReady && minTimePassed);

  return (
    <div className="bg-[#050505] text-[#f2efe9]">
      {!reduced && <IntroMark isRevealed={isRevealed} />}

      {/* Tall wrapper: the hero stays pinned while scrolling through it bursts the portrait. */}
      <div ref={wrap} className="relative h-[230svh]">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <motion.div className="absolute inset-0 z-0" style={{ opacity: sigOpacity }}>
            <Signature ready={isRevealed} reduced={reduced} />
          </motion.div>

          <div className="absolute inset-0 z-10">
            <PortraitParticles
              src={site.portrait}
              mobile={mobile}
              reduced={reduced}
              scrollTarget={wrap}
              ready={isRevealed}
              onReady={handlePhotoReady}
            />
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
                <p>
                  {navLinks.map((l, i) => (
                    <span key={l.label}>
                      <a href={l.href} className="hover:underline">
                        {l.label}
                      </a>
                      {i < navLinks.length - 1 && ", "}
                    </span>
                  ))}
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
                animate={isRevealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
                transition={{
                  delay: reduced ? 0 : NAME_DELAY,
                  duration: 1.2,
                  ease: [0.16, 1, 0.3, 1],
                }}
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
