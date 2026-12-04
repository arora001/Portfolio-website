"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { site } from "@/content/site";
import Reveal from "@/components/Reveal";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";
import FreelanceClientsSection from "@/components/three/FreelanceClientsSection";

const PortraitParticles = dynamic(() => import("@/components/three/PortraitParticles"), { ssr: false });
const WireframeScene = dynamic(() => import("@/components/three/WireframeScene"), { ssr: false });

/*
 * ════════════════════════════════════════════════════════════════════════════
 * ANIMATION TIMINGS & BEHAVIOR CONTROLS
 * Adjust these values to fine-tune the transition & handwriting feel.
 * ════════════════════════════════════════════════════════════════════════════
 */

/** Duration (seconds) of the opening monogram "A" stroke drawing on black. */
const INTRO_DRAW_DURATION = 0.72;

/** Duration (seconds) for the black overlay veil to smoothly dissolve into the portrait. */
const OVERLAY_FADE_DURATION = 0.55;

/**
 * Delay (seconds) after the overlay begins dissolving before the full hero
 * signature begins sweeping across the assembling portrait.
 */
const SIG_START = 0.08;

/**
 * Delay (seconds) after the overlay begins fading before the large name
 * "Arsh Arora" rises up into position.
 */
const NAME_DELAY = 0.78;

type StrokeEaseMode = "flow" | "whip" | "cursive";

/**
 * Per-stroke handwriting choreography tuned to the real pen cadence:
 *  0: Capital "A" — confident sweep down the hook, up to apex, and straight down
 *  1: Diagonal Slash — swift ballistic crossbar flourish
 *  2: Cursive "rsh" — fluid readable loop rhythm above the slash
 *  3: Cursive "rora" — lyrical lower cadence ending in the right tail
 */
const SIG_STROKE_SPECS: readonly { duration: number; gapAfter: number; mode: StrokeEaseMode }[] = [
  { duration: 0.58, gapAfter: 0.11, mode: "flow" },
  { duration: 0.34, gapAfter: 0.14, mode: "whip" },
  { duration: 0.88, gapAfter: 0.12, mode: "cursive" },
  { duration: 1.04, gapAfter: 0.0, mode: "cursive" },
];

/** Precomputed timeline windows (in seconds from `SIG_START`) for each pen stroke. */
const SIG_TIMELINE = site.signature.reduce<
  { start: number; end: number; duration: number; mode: StrokeEaseMode }[]
>((acc, _, i) => {
  const spec = SIG_STROKE_SPECS[i] ?? { duration: 0.7, gapAfter: 0.1, mode: "cursive" as const };
  const start = i === 0 ? SIG_START : acc[i - 1].end + (SIG_STROKE_SPECS[i - 1]?.gapAfter ?? 0.1);
  return [...acc, { start, end: start + spec.duration, duration: spec.duration, mode: spec.mode }];
}, []);

function easeStroke(t: number, mode: StrokeEaseMode): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (mode === "whip") {
    return 1 - Math.pow(1 - t, 2.5);
  }
  const cubic = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  if (mode === "cursive") {
    // Keep ink speed steady through loops rather than rushing the middle curves
    return t * 0.55 + cubic * 0.45;
  }
  return cubic;
}

/** Opening mark: the first stroke of the signature ("A"), drawn alone on black before zooming open into the hero. */
function IntroMark({ isRevealed }: { isRevealed: boolean }) {
  return (
    <motion.div
      aria-hidden
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#050505]"
      initial={{ opacity: 1 }}
      animate={isRevealed ? { opacity: 0, transitionEnd: { display: "none" } } : { opacity: 1 }}
      transition={{ duration: OVERLAY_FADE_DURATION, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.svg
        viewBox="35 85 160 335"
        className="h-24 w-auto sm:h-28"
        fill="none"
        animate={isRevealed ? { scale: 1.85, opacity: 0 } : { scale: 1, opacity: 1 }}
        transition={{ duration: OVERLAY_FADE_DURATION * 0.85, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.path
          d={site.signature[0]}
          stroke="rgba(255,255,255,0.18)"
          strokeWidth={14}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            pathLength: { delay: 0.06, duration: INTRO_DRAW_DURATION, ease: [0.45, 0, 0.25, 1] },
            opacity: { delay: 0.06, duration: 0.08, ease: "easeOut" },
          }}
        />
        <motion.path
          d={site.signature[0]}
          stroke="#ffffff"
          strokeWidth={5.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            pathLength: { delay: 0.06, duration: INTRO_DRAW_DURATION, ease: [0.45, 0, 0.25, 1] },
            opacity: { delay: 0.06, duration: 0.08, ease: "easeOut" },
          }}
        />
      </motion.svg>
    </motion.div>
  );
}

/** Hand-drawn signature with per-stroke calligraphic pacing, layered glow, and a live nib light head. */
function Signature({ ready, reduced, mobile }: { ready: boolean; reduced: boolean; mobile: boolean }) {
  const coreRefs = useRef<(SVGPathElement | null)[]>([]);
  const glowRefs = useRef<(SVGPathElement | null)[]>([]);
  const nibRef = useRef<SVGGElement>(null);
  const lengthsRef = useRef<number[]>([]);

  useEffect(() => {
    const lens = site.signature.map((_, i) => coreRefs.current[i]?.getTotalLength() ?? 1000);
    lengthsRef.current = lens;

    site.signature.forEach((_, i) => {
      const len = lens[i];
      const core = coreRefs.current[i];
      const glow = glowRefs.current[i];
      if (!core || !glow) return;

      core.style.strokeDasharray = `${len}`;
      glow.style.strokeDasharray = `${len}`;

      if (reduced) {
        core.style.strokeDashoffset = "0";
        core.style.strokeOpacity = "0.9";
        glow.style.strokeDashoffset = "0";
        glow.style.strokeOpacity = "0.18";
      } else {
        core.style.strokeDashoffset = `${len}`;
        core.style.strokeOpacity = "0";
        glow.style.strokeDashoffset = `${len}`;
        glow.style.strokeOpacity = "0";
      }
    });

    if (nibRef.current) {
      nibRef.current.style.opacity = "0";
    }
  }, [reduced]);

  useEffect(() => {
    if (reduced || !ready) return;

    let rafId = 0;
    const t0 = performance.now();
    const lastEnd = SIG_TIMELINE[SIG_TIMELINE.length - 1]?.end ?? 3.0;
    const totalDuration = lastEnd + 0.4; // keep running briefly so nib spark softly fades out

    const tick = (now: number) => {
      const elapsed = (now - t0) / 1000;
      let activeNibPt: DOMPoint | null = null;
      let activeNibOpacity = 0;

      for (let i = 0; i < site.signature.length; i++) {
        const core = coreRefs.current[i];
        const glow = glowRefs.current[i];
        const len = lengthsRef.current[i] ?? 1000;
        const win = SIG_TIMELINE[i];
        if (!core || !glow || !win) continue;

        if (elapsed < win.start) {
          core.style.strokeDashoffset = `${len}`;
          core.style.strokeOpacity = "0";
          glow.style.strokeDashoffset = `${len}`;
          glow.style.strokeOpacity = "0";
        } else if (elapsed < win.end) {
          const rawT = (elapsed - win.start) / win.duration;
          const p = easeStroke(rawT, win.mode);
          const dashOffset = `${len * (1 - p)}`;
          const fadeIn = Math.min(rawT * 7, 1);

          core.style.strokeDashoffset = dashOffset;
          core.style.strokeOpacity = `${fadeIn}`;
          glow.style.strokeDashoffset = dashOffset;
          glow.style.strokeOpacity = `${0.24 * fadeIn}`;

          activeNibPt = core.getPointAtLength(Math.min(Math.max(p * len, 0), len));
          // Taper nib brightness cleanly at touchdown and pen lift
          const edgeEnvelope = Math.min(rawT * 8, 1) * Math.min((1 - rawT) * 7, 1);
          activeNibOpacity = Math.min(Math.max(edgeEnvelope, 0), 1);
        } else {
          const settle = Math.min((elapsed - win.end) / 0.35, 1);
          core.style.strokeDashoffset = "0";
          core.style.strokeOpacity = `${1 - settle * 0.1}`;
          glow.style.strokeDashoffset = "0";
          glow.style.strokeOpacity = `${0.24 - settle * 0.06}`;
        }
      }

      const nib = nibRef.current;
      if (nib) {
        if (activeNibPt && activeNibOpacity > 0.01) {
          nib.setAttribute("transform", `translate(${activeNibPt.x.toFixed(2)} ${activeNibPt.y.toFixed(2)})`);
          nib.style.opacity = activeNibOpacity.toFixed(3);
        } else if (elapsed >= lastEnd && elapsed < totalDuration) {
          const tailFade = 1 - (elapsed - lastEnd) / 0.4;
          const lastPath = coreRefs.current[site.signature.length - 1];
          const lastLen = lengthsRef.current[site.signature.length - 1] ?? 0;
          if (lastPath && lastLen > 0) {
            const pt = lastPath.getPointAtLength(lastLen);
            nib.setAttribute("transform", `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`);
          }
          nib.style.opacity = Math.max(tailFade * 0.55, 0).toFixed(3);
        } else {
          nib.style.opacity = "0";
        }
      }

      if (elapsed < totalDuration) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [ready, reduced]);

  return (
    <svg
      viewBox={site.signatureViewBox}
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute left-[48.5%] top-[4%] h-[70%] w-[min(1300px,96vw)] -translate-x-1/2 drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)]"
      fill="none"
      aria-hidden
    >
      <defs>
        <radialGradient id="sig-nib-glow">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="32%" stopColor="#d8f0ff" stopOpacity="0.65" />
          <stop offset="68%" stopColor="#7c5cff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#7c5cff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {site.signature.map((d, i) => (
        <g key={i}>
          <path
            ref={(el) => {
              glowRefs.current[i] = el;
            }}
            d={d}
            stroke="#ffffff"
            strokeWidth={mobile ? 4.8 : 3.4}
            strokeOpacity={reduced ? 0.18 : 0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            ref={(el) => {
              coreRefs.current[i] = el;
            }}
            d={d}
            stroke="#ffffff"
            strokeWidth={mobile ? 1.85 : 1.3}
            strokeOpacity={reduced ? 0.9 : 0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ))}

      {/* Luminous pen tip tracking the active stroke point */}
      <g ref={nibRef} style={{ opacity: 0, mixBlendMode: "screen" }}>
        <circle r={16} fill="url(#sig-nib-glow)" />
        <circle r={2.2} fill="#ffffff" />
      </g>
    </svg>
  );
}

/** Hero and section navigation links */
const navLinks = [
  { label: "Work", href: "#work" },
  { label: "Clients", href: "#clients" },
  { label: "About", href: "#about" },
  { label: "Path", href: "#path" },
  { label: "Contact", href: "#contact" },
];

export default function CustomConcept() {
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();
  const wrap = useRef<HTMLDivElement>(null);
  const workRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const sigOpacity = useTransform(scrollYProgress, [0, 0.38], [1, 0]);
  const sigY = useTransform(scrollYProgress, [0, 0.42], [0, -48]);
  const sigScale = useTransform(scrollYProgress, [0, 0.42], [1, 1.05]);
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
    <div className="relative bg-[#050505] text-[#f2efe9]">
      {!reduced && <IntroMark isRevealed={isRevealed} />}

      {/* Signature sits cleanly behind the particle portrait (z-0) and fades as you scroll */}
      <motion.div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        style={{ opacity: sigOpacity, y: sigY, scale: sigScale }}
      >
        <Signature ready={isRevealed} reduced={reduced} mobile={mobile} />
      </motion.div>

      {/* Global 3D scene: stays pinned in front of the signature (z-[1]) across the whole document */}
      <div className="pointer-events-none fixed inset-0 z-[1]">
        <PortraitParticles
          src={site.portrait}
          mobile={mobile}
          reduced={reduced}
          scrollTarget={wrap}
          workTarget={workRef}
          ready={isRevealed}
          onReady={handlePhotoReady}
        />
      </div>

      {/* Persistent global header */}
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-[var(--gutter)] py-5 font-mono text-[11px] uppercase tracking-[0.25em] mix-blend-difference">
        <a href="#top" className="font-bold">
          {site.initials}
        </a>
        <nav className="hidden gap-8 sm:flex">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} className="opacity-70 transition-opacity hover:opacity-100">
              {l.label}
            </a>
          ))}
        </nav>
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#3dff9a]" />
          <span className="hidden sm:inline">{site.availability}</span>
        </span>
      </header>

      {/* Hero wrapper: stays pinned while scrolling through it bursts the portrait */}
      <div id="top" ref={wrap} className="relative z-10 h-[210svh]">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <motion.div
            style={{ opacity: textOpacity, y: textY }}
            className="pointer-events-none relative z-20 flex h-full flex-col justify-between px-[var(--gutter)] pb-6 pt-20"
          >
            {/* Meta row */}
            <div className="grid grid-cols-2 gap-4 font-mono text-[11px] uppercase tracking-[0.2em] text-white/50 sm:grid-cols-3">
              <div>
                <p className="text-white/30">Role:</p>
                <p className="text-white/80">{site.role}</p>
              </div>
              <div className="hidden sm:block">
                <p className="text-white/30">Based in:</p>
                <p className="text-white/80">{site.location}</p>
              </div>
              <div className="justify-self-end text-right">
                <p className="text-white/30">Index:</p>
                <p className="text-white/80">Selected Works &apos;26</p>
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-end justify-between gap-6">
                <p className="max-w-[22rem] text-sm leading-relaxed text-white/70">{site.tagline}</p>
                <a
                  href="#work"
                  data-cursor="scroll"
                  className="pointer-events-auto shrink-0 rounded-full border border-white/25 bg-white/5 px-4 py-2 font-mono text-[11px] uppercase tracking-wider backdrop-blur transition-colors hover:bg-white hover:text-black"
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

      <main className="relative">
        <div className="relative z-10">
        {/* Selected work — 3D Void shader panels bloom out from portrait pixels opposite each project */}
        <section id="work" ref={workRef} className="px-[var(--gutter)] py-28">
          <p className="mb-14 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(01) Selected work</p>
          <div className="space-y-20 sm:space-y-28">
            {site.projects.map((p, i) => (
              <article
                key={p.slug}
                data-project-index={i}
                className={`flex min-h-[82svh] flex-col justify-center ${
                  i % 2 === 0 ? "sm:items-start" : "sm:items-end sm:text-right"
                }`}
              >
                <span className="font-mono text-sm text-white/50">
                  {String(i + 1).padStart(2, "0")} / {p.kind} / {p.year}
                </span>
                <Reveal
                  text={p.title}
                  as="h2"
                  className="mt-3 font-serif text-[clamp(2.8rem,8vw,7.2rem)] font-bold italic leading-[0.92] tracking-tight"
                />
                <p className="mt-6 max-w-md text-base leading-relaxed text-white/70">{p.blurb}</p>
                <div className={`mt-6 flex flex-wrap gap-2 ${i % 2 ? "sm:justify-end" : ""}`}>
                  {p.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full border border-white/20 bg-white/5 px-3 py-1 font-mono text-[11px] uppercase tracking-wider backdrop-blur-sm"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                {p.href ? (
                  <a
                    href={p.href}
                    target="_blank"
                    rel="noreferrer"
                    data-cursor="view"
                    className="mt-8 inline-block font-mono text-xs uppercase tracking-[0.3em] underline decoration-white/30 underline-offset-8 transition-colors hover:text-white hover:decoration-white"
                  >
                    View case study →
                  </a>
                ) : (
                  <span className="mt-8 inline-block font-mono text-[11px] uppercase tracking-[0.28em] text-cyan/80">
                    Coded 60s motion panel · live in stage
                  </span>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Freelance Clients — 3D Shiny Chrome Sphere + Revolving & Rotating Indexed Mockup Squares */}
        <FreelanceClientsSection />

        {/* About */}
        <section id="about" className="flex min-h-[85svh] items-center px-[var(--gutter)] py-28 sm:py-32">
          <div className="max-w-4xl">
            <p className="mb-10 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(03) About</p>
            <Reveal
              text={site.about[0]}
              as="p"
              className="font-serif text-[clamp(1.8rem,4.2vw,3.6rem)] italic leading-[1.15]"
              stagger={0.02}
            />
            <Reveal
              text={site.about[1]}
              as="p"
              className="mt-10 max-w-xl text-lg leading-relaxed text-white/70"
              stagger={0.01}
            />
          </div>
        </section>

        {/* Path: Experience, Education, Skills & Research Builds */}
        <section id="path" className="px-[var(--gutter)] py-28 sm:py-32">
          <p className="mb-10 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(04) Path</p>
          <div className="grid gap-16 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-16">
              <div>
                <h3 className="mb-5 font-mono text-[11px] uppercase tracking-[0.3em] text-white/45">
                  Experience &amp; Leadership
                </h3>
                <ol className="divide-y divide-white/10 border-y border-white/10 backdrop-blur-[2px]">
                  {site.experience.map((r) => (
                    <li key={`${r.org}-${r.title}`} className="grid gap-2 py-7 sm:grid-cols-[150px_1fr]">
                      <span className="font-mono text-xs text-white/50">{r.period}</span>
                      <div>
                        <h4 className="text-xl font-semibold sm:text-2xl">
                          {r.title} <span className="font-serif italic text-white/60">at {r.org}</span>
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed text-white/65 sm:text-base">{r.summary}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <h3 className="mb-5 font-mono text-[11px] uppercase tracking-[0.3em] text-white/45">
                  Education
                </h3>
                <ol className="divide-y divide-white/10 border-y border-white/10 backdrop-blur-[2px]">
                  {site.education.map((ed) => (
                    <li key={ed.school} className="grid gap-2 py-7 sm:grid-cols-[150px_1fr]">
                      <span className="font-mono text-xs text-white/50">{ed.period}</span>
                      <div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-xl font-semibold sm:text-2xl">{ed.school}</h4>
                          <span className="rounded-full border border-cyan/35 bg-cyan/10 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-cyan">
                            {ed.score}
                          </span>
                        </div>
                        <p className="mt-1 font-serif text-lg italic text-white/75">{ed.degree}</p>
                        <p className="mt-2 text-sm leading-relaxed text-white/60">{ed.focus}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="space-y-12">
              <div className="grid grid-cols-2 gap-8">
                {Object.entries(site.skills).map(([group, items]) => (
                  <div key={group}>
                    <h4 className="mb-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/50">{group}</h4>
                    <ul className="space-y-1.5">
                      {items.map((s) => (
                        <li key={s} className="text-base text-white/90 sm:text-lg">
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="border-t border-white/10 pt-8">
                <h4 className="mb-4 font-mono text-[11px] uppercase tracking-[0.3em] text-white/50">
                  Additional ML Research Builds
                </h4>
                <div className="space-y-4">
                  {site.researchProjects.map((rp) => (
                    <div
                      key={rp.title}
                      className="rounded-xl border border-white/10 bg-white/[0.025] p-4 backdrop-blur-sm"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-white/45">
                        <span>{rp.org}</span>
                        <span>{rp.period}</span>
                      </div>
                      <p className="mt-1.5 text-base font-semibold text-white">{rp.title}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-white/60">{rp.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-white/10 pt-8">
                <h4 className="mb-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/50">
                  Honors &amp; Competitions
                </h4>
                <ul className="space-y-2 text-sm text-white/75">
                  {site.achievements.map((a) => (
                    <li key={a} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
        </div>

        {/* Contact — elevated above the fixed header so the hot red section wipes cleanly across the top */}
        <section id="contact" className="relative z-[55] flex min-h-[100svh] flex-col justify-between overflow-hidden bg-hot text-black">
          <div className="pointer-events-none absolute -right-20 top-0 h-full w-[60%] opacity-90 mix-blend-multiply">
            <WireframeScene shape="ico" color="#000000" mobile={mobile} reduced={reduced} />
          </div>
          <div className="relative p-4 py-16 lg:p-10 lg:py-24">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em]">[05] — Contact</p>
            <h2 className="mt-6 font-display text-[22vw] uppercase leading-[0.8] sm:text-[16vw]">
              Say
              <br />
              Hello
            </h2>
            <a
              href={`mailto:${site.email}`}
              data-cursor="email"
              className="mt-10 inline-block border-2 border-black bg-black px-6 py-4 font-mono text-sm uppercase text-hot shadow-[8px_8px_0_0_#000] transition-transform hover:-translate-y-1"
            >
              {site.email} →
            </a>
            <div className="mt-12 grid grid-cols-2 border-2 border-black sm:grid-cols-4">
              {site.socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  className="border-black p-4 font-mono text-xs uppercase transition-colors odd:border-r-2 hover:bg-black hover:text-hot sm:border-r-2 sm:last:border-r-0 [&:nth-child(-n+2)]:border-b-2 sm:[&:nth-child(-n+2)]:border-b-0"
                >
                  {s.label} ↗<span className="block opacity-60">{s.handle}</span>
                </a>
              ))}
            </div>
          </div>
          <footer className="relative flex justify-between border-t-2 border-black px-4 py-3 pb-20 font-mono text-[11px] uppercase">
            <span>© {site.name}</span>
            <span>Built with Next.js / R3F</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
