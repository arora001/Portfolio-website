"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { FreelanceClient, site } from "@/content/site";
import { drawClientFrontCard } from "./clientArtwork";
import Reveal from "@/components/Reveal";

const ClientsOrbitSphere = dynamic(() => import("./ClientsOrbitSphere"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase tracking-[0.3em] text-white/40">
      Initializing 3D orbit…
    </div>
  ),
});

function ClientArtworkPreviewCanvas({
  client,
  displaySize = 640,
  className = "",
}: {
  client: FreelanceClient;
  displaySize?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(displaySize * dpr);
    const scale = px / 640;
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(scale, scale);
    drawClientFrontCard(ctx, client, 640);
    ctx.restore();
  }, [client, displaySize]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`${client.name} coded mockup preview`}
      className={className}
    />
  );
}

export default function FreelanceClientsSection() {
  const clients = site.freelanceClients;
  const [{ activeIdx, locked }, setOrbitState] = useState({ activeIdx: 0, locked: false });
  const [paused, setPaused] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);

  const activeClient = clients[activeIdx] ?? clients[0];
  const [primary, accent] = activeClient.palette;

  const setActiveIdx = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setOrbitState((s) => ({
        ...s,
        activeIdx: typeof updater === "function" ? updater(s.activeIdx) : updater,
      }));
    },
    [],
  );

  const handleSelectClient = useCallback((idx: number) => {
    setOrbitState((s) => ({
      activeIdx: idx,
      locked: s.activeIdx === idx ? !s.locked : true,
    }));
  }, []);

  // Keyboard navigation when inspecting zoomed mockup
  useEffect(() => {
    if (!inspectOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectOpen(false);
      if (e.key === "ArrowRight") setActiveIdx((i) => (i + 1) % clients.length);
      if (e.key === "ArrowLeft") setActiveIdx((i) => (i - 1 + clients.length) % clients.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectOpen, clients.length, setActiveIdx]);

  return (
    <section id="clients" className="px-[var(--gutter)] py-28 sm:py-36">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.3em] text-cyan">
            (02) Freelance clients
          </p>
          <h2 className="text-[clamp(2.4rem,5.5vw,5rem)] font-bold leading-[0.95] tracking-tight">
            <Reveal text="Built for founders" as="span" className="block" />
            <span className="font-serif italic text-white/75">&amp; tricity culture.</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em]">
          <button
            type="button"
            onClick={() => setOrbitState((s) => ({ ...s, locked: !s.locked }))}
            className="rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-white/80 backdrop-blur transition-colors hover:border-white/50 hover:text-white"
          >
            {locked ? `Focus · ${activeClient.index}` : "Free Orbit · All 03"}
          </button>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className="rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-white/80 backdrop-blur transition-colors hover:border-white/50 hover:text-white"
          >
            {paused ? "Resume Spin" : "Pause Spin"}
          </button>
        </div>
      </div>

      <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-[1.25fr_1fr]">
        {/* Left: 3D Chrome Sphere + Revolving & Self-Rotating Indexed Squares */}
        <div className="relative flex min-h-[440px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#06060b]/85 shadow-[0_30px_110px_rgba(0,0,0,0.7)] backdrop-blur-md sm:min-h-[560px]">
          {/* Subtle active-client atmospheric radial wash */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 transition-all duration-700"
            style={{
              background: `radial-gradient(circle at 50% 48%, ${primary}28 0%, ${accent}12 38%, rgba(6,6,11,0) 72%)`,
            }}
          />

          {/* HUD Top Corner Metadata */}
          <div className="pointer-events-none relative z-10 flex items-center justify-between px-5 pt-4 font-mono text-[10px] uppercase tracking-[0.25em] text-white/50">
            <span className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full transition-colors duration-500"
                style={{ backgroundColor: accent }}
              />
              Chrome Sphere // Orbit 01–03
            </span>
            <span className="hidden sm:inline">Drag to tilt · Click square to focus</span>
          </div>

          {/* 3D Interactive Canvas */}
          <div className="relative flex-1 cursor-grab active:cursor-grabbing">
            <ClientsOrbitSphere
              clients={clients}
              activeIndex={activeIdx}
              locked={locked}
              paused={paused}
              onSelectClient={handleSelectClient}
              onFrontIndexChange={setActiveIdx}
            />
          </div>

          {/* Bottom Interactive Orbit Index Pills */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/45 px-4 py-3 backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2">
              {clients.map((c, i) => {
                const isActive = i === activeIdx;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectClient(i)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-all ${
                      isActive
                        ? "border-white/50 bg-white/15 text-white"
                        : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/30 hover:text-white/90"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-sm"
                      style={{ backgroundColor: c.palette[1] }}
                    />
                    <span>{c.index}</span>
                    <span className="hidden sm:inline">{c.name}</span>
                  </button>
                );
              })}
            </div>

            {locked && (
              <button
                type="button"
                onClick={() => setOrbitState((s) => ({ ...s, locked: false }))}
                className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan hover:underline"
              >
                Unlock orbit ↺
              </button>
            )}
          </div>
        </div>

        {/* Right: Indexed Selector & Client Spotlight Dossier */}
        <div className="flex flex-col justify-between gap-6">
          {/* Index Selector List */}
          <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#08080e]/85 backdrop-blur-md">
            {clients.map((c, i) => {
              const isSelected = i === activeIdx;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setOrbitState({ activeIdx: i, locked: true })}
                  className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors ${
                    isSelected ? "bg-white/[0.09]" : "hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span
                      className="font-mono text-sm font-bold tracking-wider transition-colors"
                      style={{ color: isSelected ? c.palette[1] : "rgba(255,255,255,0.42)" }}
                    >
                      {c.index}
                    </span>
                    <div>
                      <p className="text-lg font-semibold tracking-tight text-white">{c.name}</p>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-white/50">
                        {c.category}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: c.palette[0] }}
                    />
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: c.palette[1] }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Client Dossier Card */}
          <div
            className="flex flex-1 flex-col justify-between rounded-2xl border bg-[#09090f]/90 p-6 backdrop-blur-md transition-colors duration-500"
            style={{ borderColor: `${accent}44` }}
          >
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em]">
                    <span
                      className="rounded px-2 py-0.5 font-bold"
                      style={{ backgroundColor: `${primary}33`, color: accent }}
                    >
                      INDEX {activeClient.index}
                    </span>
                    <span className="text-white/50">
                      {activeClient.location} · {activeClient.year}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-2xl italic leading-snug text-white sm:text-3xl">
                    &ldquo;{activeClient.headline}&rdquo;
                  </h3>
                </div>

                {/* Live Coded Miniature Square */}
                <button
                  type="button"
                  onClick={() => setInspectOpen(true)}
                  aria-label={`Inspect ${activeClient.name} mockup`}
                  className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/20 transition-transform hover:scale-105"
                >
                  <ClientArtworkPreviewCanvas
                    client={activeClient}
                    displaySize={160}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-[9px] uppercase tracking-wider text-white opacity-0 transition-opacity group-hover:opacity-100">
                    Zoom ↗
                  </span>
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-white/70">{activeClient.summary}</p>

              {/* Key Highlights / Metrics from HTML mockup */}
              <div className="mt-5 flex flex-wrap gap-2">
                {activeClient.metrics.map((m) => (
                  <span
                    key={m}
                    className="rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-white/85"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div className="flex flex-wrap gap-1.5">
                {activeClient.deliverables.map((d) => (
                  <span
                    key={d}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white/55"
                  >
                    {d}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setInspectOpen(true)}
                className="font-mono text-xs uppercase tracking-[0.24em] transition-colors hover:text-white"
                style={{ color: accent }}
              >
                Inspect mockup ↗
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* High-Resolution Coded Mockup Inspector Lightbox */}
      {inspectOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeClient.name} mockup inspector`}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setInspectOpen(false)}
        >
          <div
            className="relative grid w-full max-w-4xl gap-6 overflow-hidden rounded-2xl border border-white/15 bg-[#0b0b12] p-5 shadow-2xl sm:grid-cols-[1.15fr_1fr] sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="overflow-hidden rounded-xl border border-white/15 bg-black">
              <ClientArtworkPreviewCanvas
                client={activeClient}
                displaySize={640}
                className="aspect-square w-full object-contain"
              />
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="rounded px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-widest"
                    style={{ backgroundColor: `${primary}33`, color: accent }}
                  >
                    {activeClient.index} / {activeClient.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectOpen(false)}
                    className="rounded-full border border-white/20 px-3 py-1 font-mono text-xs text-white/70 hover:border-white hover:text-white"
                  >
                    Close ✕
                  </button>
                </div>

                <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-white/50">
                  {activeClient.category} · {activeClient.location}
                </p>
                <h4 className="mt-2 font-serif text-3xl italic text-white">
                  {activeClient.tagline}
                </h4>
                <p className="mt-4 text-sm leading-relaxed text-white/75">{activeClient.summary}</p>

                <div className="mt-5">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-white/45">
                    Deliverables
                  </p>
                  <ul className="space-y-1.5 font-mono text-xs text-white/80">
                    {activeClient.deliverables.map((d) => (
                      <li key={d}>→ {d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 font-mono text-xs uppercase tracking-widest">
                <button
                  type="button"
                  onClick={() => setActiveIdx((i) => (i - 1 + clients.length) % clients.length)}
                  className="text-white/60 hover:text-white"
                >
                  ← Prev
                </button>
                <span className="text-white/40">
                  {activeClient.index} / {String(clients.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveIdx((i) => (i + 1) % clients.length)}
                  className="text-white/60 hover:text-white"
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
