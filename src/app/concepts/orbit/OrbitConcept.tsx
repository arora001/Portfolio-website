"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "framer-motion";
import { site, type Project } from "@/content/site";
import Reveal from "@/components/Reveal";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";
import type { Planet } from "@/components/three/OrbitScene";

const OrbitScene = dynamic(() => import("@/components/three/OrbitScene"), { ssr: false });

const planets: Planet[] = [
  { id: "about", label: "About", color: "#ff7ae0", shape: "ico" },
  { id: "work", label: "Work", color: "#5a8cff", shape: "torus" },
  { id: "path", label: "Path", color: "#c6ff3a", shape: "box" },
  { id: "contact", label: "Contact", color: "#ffb347", shape: "ringed" },
];

const chipColors = ["#ff7ae0", "#5a8cff", "#c6ff3a", "#ffb347", "#00e0ff", "#b69cff"];

function SectionTitle({ kicker, title, color }: { kicker: string; title: string; color: string }) {
  return (
    <div className="mb-10">
      <span
        className="inline-block rounded-full px-3 py-1 font-round text-[11px] font-semibold uppercase tracking-wider text-black"
        style={{ background: color }}
      >
        {kicker}
      </span>
      <Reveal text={title} as="h2" className="mt-4 block font-round text-[clamp(2.2rem,6vw,4.5rem)] font-bold leading-[1]" />
    </div>
  );
}

/** Card that tilts toward the cursor with a moving glossy highlight. */
function TiltCard({ project, index }: { project: Project; index: number }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [10, -10]), { stiffness: 200, damping: 20 });
  const ry = useSpring(useTransform(mx, [0, 1], [-12, 12]), { stiffness: 200, damping: 20 });
  const gx = useTransform(mx, (v) => `${v * 100}%`);
  const gy = useTransform(my, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.35), transparent 50%)`;

  return (
    <motion.a
      ref={ref}
      href={project.href ?? "#"}
      data-cursor="peek"
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width);
        my.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        mx.set(0.5);
        my.set(0.5);
      }}
      initial={{ opacity: 0, y: 60, rotate: index % 2 ? 3 : -3 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ type: "spring", stiffness: 120, damping: 16, delay: (index % 2) * 0.08 }}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className="group relative block overflow-hidden rounded-[2rem] bg-white/[0.04] p-3 ring-1 ring-white/10"
    >
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-[1.5rem]"
        style={{ background: `radial-gradient(120% 120% at 0% 0%, ${project.palette[0]}, ${project.palette[1]})` }}
      >
        <motion.div
          className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/30 blur-2xl"
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 5 + index }}
        />
        <span className="absolute bottom-4 left-5 font-round text-6xl font-bold text-black/80">
          {String(index + 1).padStart(2, "0")}
        </span>
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: glare }} />
      </div>
      <div className="flex items-start justify-between gap-4 px-3 pb-3 pt-5">
        <div>
          <h3 className="font-round text-2xl font-bold">{project.title}</h3>
          <p className="mt-2 text-sm text-white/65">{project.blurb}</p>
        </div>
        <span className="mt-1 shrink-0 rounded-full bg-white px-3 py-1 font-round text-[10px] font-bold uppercase text-black transition-transform group-hover:rotate-12">
          {project.kind}
        </span>
      </div>
    </motion.a>
  );
}

/** Button that is pulled toward the cursor. */
function Magnetic({ children, href }: { children: React.ReactNode; href: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const x = useSpring(0, { stiffness: 180, damping: 14 });
  const y = useSpring(0, { stiffness: 180, damping: 14 });
  return (
    <motion.a
      ref={ref}
      href={href}
      data-cursor="hi!"
      style={{ x, y }}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * 0.35);
        y.set((e.clientY - (r.top + r.height / 2)) * 0.35);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className="inline-flex items-center gap-3 rounded-full bg-[#ffb347] px-8 py-5 font-round text-lg font-bold text-black sm:px-12 sm:py-7 sm:text-2xl"
    >
      {children}
    </motion.a>
  );
}

export default function OrbitConcept() {
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();
  const lenis = useLenis();
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [diveId, setDiveId] = useState<string | null>(null);
  const labels = useRef<Record<string, HTMLElement | null>>({});
  const playground = useRef<HTMLDivElement>(null);
  const allSkills = Object.values(site.skills).flat();
  const cursorLabel = planets.find((p) => p.id === hoverId)?.label;

  const goTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6 });
    else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  };

  /** Camera dives into the planet, then the page scrolls to its section and the camera eases home. */
  const dive = (id: string) => {
    if (diveId) return;
    setHoverId(null);
    setDiveId(id);
    window.setTimeout(
      () => {
        goTo(id);
        window.setTimeout(() => setDiveId(null), 900);
      },
      reduced ? 0 : 850,
    );
  };

  return (
    <div className="relative bg-[#06050c] text-white">
      {/* Hero galaxy */}
      <section
        id="top"
        className="relative h-[100svh] overflow-hidden"
        data-cursor={cursorLabel}
        onPointerLeave={() => setHoverId(null)}
      >
        <div className="absolute inset-0">
          <OrbitScene
            planets={planets}
            mobile={mobile}
            reduced={reduced}
            hoverId={hoverId}
            onHover={setHoverId}
            diveId={diveId}
            onDive={dive}
            labels={labels}
          />
        </div>
        {/* Planet labels: real buttons (keyboard + screen readers), positioned by the scene each frame. */}
        <nav aria-label="Sections" className="pointer-events-none absolute inset-0 z-20">
          {planets.map((p) => (
            <button
              key={p.id}
              ref={(el) => {
                labels.current[p.id] = el;
              }}
              onClick={() => dive(p.id)}
              onPointerEnter={() => setHoverId(p.id)}
              onPointerLeave={() => setHoverId(null)}
              onFocus={() => setHoverId(p.id)}
              onBlur={() => setHoverId(null)}
              data-cursor="go"
              className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-full px-3 py-1 font-round text-[11px] font-semibold uppercase tracking-wider opacity-0 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white ${
                hoverId === p.id ? "bg-white text-black" : "bg-black/50 text-white"
              }`}
            >
              {p.label}
            </button>
          ))}
        </nav>
        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-between p-[var(--gutter)]">
          <div className="flex items-start justify-between">
            <span className="font-round text-sm font-bold">{site.initials}</span>
            <span className="rounded-full bg-white/10 px-3 py-1 font-round text-[11px] backdrop-blur">
              ● {site.availability}
            </span>
          </div>
          <div>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="font-round text-sm text-white/60"
            >
              hey, I&apos;m
            </motion.p>
            <Reveal
              text={site.name}
              as="h1"
              by="char"
              className="block font-round text-[clamp(3rem,10vw,9rem)] font-black leading-[0.9] tracking-tight"
            />
            <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <p className="max-w-sm text-white/70">{site.tagline}</p>
              <motion.p
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ repeat: Infinity, duration: 2.4 }}
                className="font-round text-xs uppercase tracking-widest text-white/70"
              >
                ✦ click a planet to travel
              </motion.p>
            </div>
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="px-[var(--gutter)] py-32">
        <div className="mx-auto max-w-5xl">
          <SectionTitle kicker="About" title="A little about me" color="#ff7ae0" />
          <div className="rounded-[2.5rem] bg-gradient-to-br from-[#ff7ae0]/20 via-white/[0.03] to-[#5a8cff]/20 p-[1px]">
            <div className="rounded-[2.5rem] bg-[#0b0a14] p-8 sm:p-14">
              <p className="text-[clamp(1.3rem,2.6vw,2.2rem)] leading-snug">{site.about[0]}</p>
              <p className="mt-8 max-w-2xl text-white/60">{site.about[1]}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Work */}
      <section id="work" className="px-[var(--gutter)] py-24">
        <div className="mx-auto max-w-6xl">
          <SectionTitle kicker="Work" title="Things I've made" color="#5a8cff" />
          <div className="grid gap-8 md:grid-cols-2">
            {site.projects.map((p, i) => (
              <TiltCard key={p.slug} project={p} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* Path + skills playground */}
      <section id="path" className="px-[var(--gutter)] py-32">
        <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-2">
          <div>
            <SectionTitle kicker="Path" title="Where I've been" color="#c6ff3a" />
            <ol className="relative space-y-10 border-l-2 border-dashed border-white/15 pl-8">
              {site.experience.map((r, i) => (
                <motion.li
                  key={r.org}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="relative"
                >
                  <span
                    className="absolute -left-[43px] top-1 h-5 w-5 rounded-full ring-4 ring-[#06050c]"
                    style={{ background: chipColors[i % chipColors.length] }}
                  />
                  <p className="font-round text-xs text-white/50">{r.period}</p>
                  <h3 className="mt-1 font-round text-xl font-bold">
                    {r.title} · {r.org}
                  </h3>
                  <p className="mt-1 text-sm text-white/60">{r.summary}</p>
                </motion.li>
              ))}
            </ol>
          </div>
          <div>
            <SectionTitle kicker="Toolbox" title="Drag my skills around" color="#00e0ff" />
            <div
              ref={playground}
              className="relative flex min-h-[380px] flex-wrap content-start gap-3 overflow-hidden rounded-[2rem] bg-white/[0.03] p-6 ring-1 ring-white/10"
            >
              {allSkills.map((s, i) => (
                <motion.span
                  key={s}
                  drag
                  dragConstraints={playground}
                  dragElastic={0.35}
                  dragTransition={{ bounceStiffness: 400, bounceDamping: 12 }}
                  whileHover={{ scale: 1.08, rotate: i % 2 ? 4 : -4 }}
                  whileDrag={{ scale: 1.2, rotate: 0, zIndex: 10 }}
                  data-cursor="drag"
                  className="select-none rounded-full px-4 py-2 font-round text-sm font-semibold text-black shadow-lg"
                  style={{ background: chipColors[i % chipColors.length] }}
                >
                  {s}
                </motion.span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="px-[var(--gutter)] pb-40 pt-24 text-center">
        <SectionTitle kicker="Contact" title="Let's build something fun" color="#ffb347" />
        <Magnetic href={`mailto:${site.email}`}>Say hello ✦</Magnetic>
        <ul className="mt-14 flex flex-wrap justify-center gap-3">
          {site.socials.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="inline-block rounded-full px-5 py-2 font-round text-sm ring-1 ring-white/20 transition-colors hover:bg-white hover:text-black"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <button
          onClick={() => goTo("top")}
          className="mt-16 font-round text-xs uppercase tracking-widest text-white/50 hover:text-white"
        >
          ↑ back to the galaxy
        </button>
      </section>
    </div>
  );
}
