import Link from "next/link";
import { site } from "@/content/site";

const concepts = [
  {
    href: "/concepts/void",
    name: "Void",
    lead: "Cinematic-led",
    desc: "A glowing, morphing shader blob that follows your cursor. Scrolling flies the camera through space past your projects floating as light panels.",
    swatch: "linear-gradient(135deg,#7c5cff,#00e0ff 60%,#ff8a3d)",
  },
  {
    href: "/concepts/grid",
    name: "Grid",
    lead: "Brutalist-led",
    desc: "Huge kinetic type on a raw grid with a 3D wireframe slicing through it. Hard colour blocks, marquees, mono labels and offset shadows.",
    swatch: "linear-gradient(135deg,#d4ff3a 0 50%,#ff3d2e 50% 100%)",
  },
  {
    href: "/concepts/orbit",
    name: "Orbit",
    lead: "Playful-3D-led",
    desc: "An interactive particle galaxy with an orbiting object for each section. Click a planet and the camera dives in. Draggable skills, tilting cards.",
    swatch: "radial-gradient(circle at 30% 30%,#ff7ae0,#5a8cff 55%,#c6ff3a)",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center gap-12 px-[var(--gutter)] py-20">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-fg-muted">
          {site.name} · portfolio · design exploration
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">Pick a direction.</h1>
        <p className="max-w-xl text-fg-muted">
          Three concepts with the same placeholder content. Open each one, scroll it and play with it.
          Then pick one or mix the parts you like.
        </p>
      </header>

      <ul className="grid gap-4 md:grid-cols-3">
        {concepts.map((c, i) => (
          <li key={c.href}>
            <Link
              href={c.href}
              data-cursor="open"
              className="group flex h-full flex-col gap-5 rounded-2xl border border-line bg-bg-raised p-5 transition-colors hover:border-white/40"
            >
              <div
                className="aspect-[4/3] w-full rounded-xl transition-transform duration-500 group-hover:scale-[1.02]"
                style={{ background: c.swatch }}
              />
              <div className="flex items-baseline justify-between">
                <h2 className="text-2xl font-bold">{c.name}</h2>
                <span className="font-mono text-xs text-fg-muted">0{i + 1}</span>
              </div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-fg-muted">{c.lead}</p>
              <p className="text-sm leading-relaxed text-fg/80">{c.desc}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
