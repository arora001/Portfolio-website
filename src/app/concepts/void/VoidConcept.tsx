"use client";

import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { site } from "@/content/site";
import Reveal from "@/components/Reveal";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";

const BlobScene = dynamic(() => import("@/components/three/BlobScene"), { ssr: false });

const nav = [
  ["About", "#about"],
  ["Work", "#work"],
  ["Path", "#path"],
  ["Contact", "#contact"],
] as const;

export default function VoidConcept() {
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();

  return (
    <div className="relative">
      <div className="fixed inset-0 z-0">
        <BlobScene mobile={mobile} reduced={reduced} />
      </div>

      {/* Header */}
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-[var(--gutter)] py-5 font-mono text-[11px] uppercase tracking-[0.25em] mix-blend-difference">
        <a href="#top" className="font-bold">
          {site.initials}
        </a>
        <nav className="hidden gap-8 sm:flex">
          {nav.map(([l, h]) => (
            <a key={h} href={h} className="opacity-70 transition-opacity hover:opacity-100">
              {l}
            </a>
          ))}
        </nav>
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#3dff9a]" />
          <span className="hidden sm:inline">{site.availability}</span>
        </span>
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section id="top" className="flex h-[100svh] flex-col justify-end px-[var(--gutter)] pb-14">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 1 }}
            className="mb-4 font-mono text-[11px] uppercase tracking-[0.3em] text-fg-muted"
          >
            Portfolio · {site.location}
          </motion.p>
          <h1 className="leading-[0.85] tracking-tight">
            <Reveal
              text={site.firstName}
              by="char"
              className="block font-serif text-[clamp(4rem,17vw,16rem)] italic"
            />
            <Reveal
              text={site.lastName}
              by="char"
              delay={0.2}
              className="block pl-[8vw] text-[clamp(4rem,17vw,16rem)] font-bold"
            />
          </h1>
          <div className="mt-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <Reveal text={site.tagline} as="p" delay={0.5} className="max-w-md text-lg text-fg/80" />
            <span className="font-mono text-[11px] uppercase tracking-[0.3em] text-fg-muted">
              Scroll to fly ↓
            </span>
          </div>
        </section>

        {/* About */}
        <section id="about" className="flex min-h-[110svh] items-center px-[var(--gutter)] py-32">
          <div className="max-w-4xl">
            <p className="mb-10 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(01) About</p>
            <Reveal
              text={site.about[0]}
              as="p"
              className="font-serif text-[clamp(1.8rem,4.2vw,3.8rem)] leading-[1.1]"
              stagger={0.02}
            />
            <Reveal
              text={site.about[1]}
              as="p"
              className="mt-10 max-w-xl text-lg leading-relaxed text-fg/70"
              stagger={0.01}
            />
          </div>
        </section>

        {/* Work — the 3D panels fly past on the right as these scroll */}
        <section id="work" className="px-[var(--gutter)]">
          <p className="mb-10 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(02) Selected work</p>
          {site.projects.map((p, i) => (
            <article
              key={p.slug}
              className={`flex min-h-[85svh] flex-col justify-center ${i % 2 === 0 ? "sm:items-start" : "sm:items-end sm:text-right"}`}
            >
              <span className="font-mono text-sm text-fg-muted">
                {String(i + 1).padStart(2, "0")} / {p.kind} / {p.year}
              </span>
              <Reveal
                text={p.title}
                as="h2"
                className="mt-2 text-[clamp(2.8rem,8vw,7.5rem)] font-bold leading-[0.9] tracking-tight"
              />
              <p className="mt-6 max-w-md text-fg/70">{p.blurb}</p>
              <div className={`mt-6 flex flex-wrap gap-2 ${i % 2 ? "sm:justify-end" : ""}`}>
                {p.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-white/20 px-3 py-1 font-mono text-[11px] uppercase tracking-wider backdrop-blur-sm"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <a
                href={p.href ?? "#"}
                data-cursor="view"
                className="mt-8 font-mono text-xs uppercase tracking-[0.3em] underline decoration-white/30 underline-offset-8 hover:decoration-white"
              >
                View case study →
              </a>
            </article>
          ))}
        </section>

        {/* Experience + skills */}
        <section id="path" className="px-[var(--gutter)] py-40">
          <p className="mb-10 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(03) Path</p>
          <div className="grid gap-16 lg:grid-cols-[1.4fr_1fr]">
            <ol className="divide-y divide-white/10 border-y border-white/10 backdrop-blur-[2px]">
              {site.experience.map((r) => (
                <li key={r.org} className="grid gap-2 py-8 sm:grid-cols-[160px_1fr]">
                  <span className="font-mono text-xs text-fg-muted">{r.period}</span>
                  <div>
                    <h3 className="text-2xl font-semibold">
                      {r.title} <span className="font-serif italic text-fg/60">at {r.org}</span>
                    </h3>
                    <p className="mt-2 text-fg/60">{r.summary}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="grid grid-cols-2 gap-8">
              {Object.entries(site.skills).map(([group, items]) => (
                <div key={group}>
                  <h4 className="mb-3 font-mono text-[11px] uppercase tracking-[0.3em] text-fg-muted">{group}</h4>
                  <ul className="space-y-1">
                    {items.map((s) => (
                      <li key={s} className="text-lg">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="flex min-h-[100svh] flex-col justify-center px-[var(--gutter)] pb-24">
          <p className="mb-6 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">(04) Contact</p>
          <h2 className="text-[clamp(3.5rem,13vw,12rem)] leading-[0.85] tracking-tight">
            <Reveal text="Let's make" by="word" className="block font-bold" />
            <Reveal text="something." by="word" delay={0.15} className="block font-serif italic" />
          </h2>
          <a
            href={`mailto:${site.email}`}
            data-cursor="say hi"
            className="mt-12 inline-block w-fit border-b border-white/40 pb-2 text-2xl transition-colors hover:border-white sm:text-4xl"
          >
            {site.email}
          </a>
          <ul className="mt-16 flex flex-wrap gap-x-10 gap-y-4 font-mono text-xs uppercase tracking-[0.25em]">
            {site.socials.map((s) => (
              <li key={s.label}>
                <a href={s.href} target="_blank" rel="noreferrer" className="opacity-60 hover:opacity-100">
                  {s.label} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
