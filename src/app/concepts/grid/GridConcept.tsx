"use client";

import dynamic from "next/dynamic";
import { motion, useScroll, useSpring, useTransform, useVelocity } from "framer-motion";
import { site } from "@/content/site";
import Marquee from "@/components/Marquee";
import Reveal from "@/components/Reveal";
import { useIsMobile, useReducedMotionPref } from "@/hooks/useMedia";

const WireframeScene = dynamic(() => import("@/components/three/WireframeScene"), { ssr: false });

const nav = [
  ["01", "About", "#about"],
  ["02", "Work", "#work"],
  ["03", "Path", "#path"],
  ["04", "Contact", "#contact"],
] as const;

function Label({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] uppercase tracking-[0.2em]">
      [{n}] — {children}
    </p>
  );
}

/** Each letter drops in, and the whole word skews with scroll velocity. */
function KineticWord({ word, delay = 0 }: { word: string; delay?: number }) {
  const { scrollY } = useScroll();
  const vel = useVelocity(scrollY);
  const smooth = useSpring(vel, { damping: 40, stiffness: 300 });
  const skew = useTransform(smooth, [-2500, 0, 2500], [12, 0, -12], { clamp: true });

  return (
    <motion.span style={{ skewX: skew }} className="flex justify-between">
      {Array.from(word.toUpperCase()).map((ch, i) => (
        <motion.span
          key={i}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          transition={{ delay: delay + i * 0.06, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ y: "-8%", color: "#d4ff3a", transition: { duration: 0.15 } }}
          className="inline-block"
        >
          {ch === " " ? " " : ch}
        </motion.span>
      ))}
    </motion.span>
  );
}

export default function GridConcept() {
  const mobile = useIsMobile();
  const reduced = useReducedMotionPref();
  const allSkills = Object.values(site.skills).flat();

  return (
    <div className="bg-grid relative bg-[#0b0b0b] text-[#f2efe9]">
      {/* Header: a strip of bordered cells */}
      <header className="sticky top-0 z-50 grid grid-cols-[auto_1fr] border-b-2 border-[#f2efe9] bg-[#0b0b0b] font-mono text-[11px] uppercase tracking-widest sm:grid-cols-[auto_repeat(4,1fr)_auto]">
        <a href="#top" className="border-r-2 border-[#f2efe9] bg-acid px-4 py-3 font-bold text-black">
          {site.initials}
        </a>
        {nav.map(([n, l, h]) => (
          <a
            key={h}
            href={h}
            className="hidden border-r-2 border-[#f2efe9] px-4 py-3 transition-colors hover:bg-[#f2efe9] hover:text-black sm:block"
          >
            <span className="opacity-50">{n}</span> {l}
          </a>
        ))}
        <span className="justify-self-end px-4 py-3 text-hot">● {site.availability}</span>
      </header>

      {/* Hero */}
      <section id="top" className="relative overflow-hidden border-b-2 border-[#f2efe9]">
        <div className="flex items-center justify-between border-b-2 border-[#f2efe9] px-4 py-2 font-mono text-[11px] uppercase tracking-widest">
          <span>{site.role}</span>
          <span className="hidden sm:inline">{site.location}</span>
        </div>
        <h1 className="relative z-0 px-3 pt-6 font-display text-[29vw] leading-[0.8] sm:text-[24vw]">
          <KineticWord word={site.firstName} />
          <KineticWord word={site.lastName} delay={0.25} />
        </h1>
        {/* The wireframe floats over the type; difference blend makes it cut through the letters. */}
        <div className="pointer-events-none absolute inset-0 z-10 mix-blend-difference">
          <WireframeScene shape="knot" mobile={mobile} reduced={reduced} />
        </div>
        <div className="relative z-20 grid border-t-2 border-[#f2efe9] sm:grid-cols-[1fr_auto]">
          <p className="p-4 text-xl font-medium sm:text-2xl">{site.tagline}</p>
          <a
            href="#work"
            className="flex items-center justify-center border-t-2 border-[#f2efe9] bg-hot px-8 py-4 font-mono text-xs font-bold uppercase tracking-widest text-black transition-colors hover:bg-acid sm:border-l-2 sm:border-t-0"
          >
            See the work ↓
          </a>
        </div>
      </section>

      {/* Marquees */}
      <div className="-rotate-1 border-y-2 border-black bg-acid py-3 text-black">
        <Marquee
          items={site.role.split(" · ").concat(["Available 2026", "Say hello"])}
          duration={18}
          itemClassName="font-display text-4xl uppercase sm:text-6xl"
        />
      </div>
      <div className="rotate-1 border-y-2 border-black bg-hot py-2 text-black">
        <Marquee items={allSkills} duration={26} reverse separator="/" itemClassName="font-mono text-sm uppercase" />
      </div>

      {/* About */}
      <section id="about" className="grid border-b-2 border-[#f2efe9] lg:grid-cols-12">
        <div className="border-b-2 border-[#f2efe9] p-4 lg:col-span-3 lg:border-b-0 lg:border-r-2">
          <Label n="01">About</Label>
          <dl className="mt-10 space-y-4 font-mono text-xs uppercase">
            <div>
              <dt className="opacity-50">Status</dt>
              <dd className="text-acid">{site.availability}</dd>
            </div>
            <div>
              <dt className="opacity-50">Based</dt>
              <dd>{site.location}</dd>
            </div>
            <div>
              <dt className="opacity-50">Does</dt>
              <dd>{site.role}</dd>
            </div>
          </dl>
        </div>
        <div className="p-4 py-16 lg:col-span-9 lg:p-10 lg:py-24">
          <Reveal
            text={site.about[0]}
            as="p"
            stagger={0.015}
            className="text-[clamp(1.8rem,4vw,3.6rem)] font-bold uppercase leading-[1] tracking-tight"
          />
          <p className="mt-10 max-w-2xl text-lg text-[#f2efe9]/70">{site.about[1]}</p>
        </div>
      </section>

      {/* Work */}
      <section id="work" className="border-b-2 border-[#f2efe9] p-4 pb-20 lg:p-10 lg:pb-28">
        <div className="mb-10 flex items-end justify-between">
          <Label n="02">Selected work</Label>
          <span className="font-display text-6xl leading-none">({site.projects.length})</span>
        </div>
        <div className="grid gap-10 md:grid-cols-2">
          {site.projects.map((p, i) => (
            <motion.a
              key={p.slug}
              href={p.href ?? "#"}
              data-cursor="open"
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 0.5, delay: (i % 2) * 0.1 }}
              className="group block border-2 border-[#f2efe9] bg-[#0b0b0b] shadow-[10px_10px_0_0_var(--acid)] transition-[transform,box-shadow] duration-150 hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[16px_16px_0_0_var(--hot)]"
            >
              <div className="flex items-center justify-between border-b-2 border-[#f2efe9] px-4 py-2 font-mono text-[11px] uppercase">
                <span>
                  {String(i + 1).padStart(2, "0")} — {p.kind}
                </span>
                <span>{p.year}</span>
              </div>
              <div
                className="relative h-48 overflow-hidden border-b-2 border-[#f2efe9] sm:h-64"
                style={{ background: `linear-gradient(90deg, ${p.palette[0]} 0 50%, ${p.palette[1]} 50% 100%)` }}
              >
                <span className="absolute -bottom-6 right-2 font-display text-[10rem] leading-none text-black/80 transition-transform duration-300 group-hover:-translate-y-4">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-display text-5xl uppercase leading-none">{p.title}</h3>
                <p className="mt-3 text-[#f2efe9]/70">{p.blurb}</p>
                <p className="mt-4 font-mono text-[11px] uppercase text-acid">
                  {p.tags.map((t) => `[${t}]`).join(" ")}
                </p>
              </div>
            </motion.a>
          ))}
        </div>
      </section>

      {/* Path */}
      <section id="path" className="border-b-2 border-[#f2efe9]">
        <div className="border-b-2 border-[#f2efe9] p-4">
          <Label n="03">Path</Label>
        </div>
        {site.experience.map((r) => (
          <div
            key={r.org}
            className="grid gap-2 border-b-2 border-[#f2efe9] p-4 transition-colors last:border-b-0 hover:bg-acid hover:text-black sm:grid-cols-[180px_1fr_1fr_2fr] sm:items-baseline"
          >
            <span className="font-mono text-xs">{r.period}</span>
            <span className="font-display text-3xl uppercase">{r.org}</span>
            <span className="font-mono text-xs uppercase">{r.title}</span>
            <span className="text-sm opacity-80">{r.summary}</span>
          </div>
        ))}
      </section>

      {/* Skills */}
      <section className="border-b-2 border-black bg-acid p-4 py-14 text-black lg:p-10">
        <Label n="03.5">Toolbox</Label>
        <div className="mt-8 grid gap-8 md:grid-cols-4">
          {Object.entries(site.skills).map(([group, items]) => (
            <div key={group} className="border-t-2 border-black pt-3">
              <h4 className="font-display text-4xl uppercase">{group}</h4>
              <p className="mt-2 font-mono text-sm uppercase leading-relaxed">{items.join(" / ")}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="relative overflow-hidden bg-hot text-black">
        <div className="pointer-events-none absolute -right-20 top-0 h-full w-[60%] opacity-90 mix-blend-multiply">
          <WireframeScene shape="ico" color="#000000" mobile={mobile} reduced={reduced} />
        </div>
        <div className="relative p-4 py-16 lg:p-10 lg:py-24">
          <Label n="04">Contact</Label>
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
    </div>
  );
}
