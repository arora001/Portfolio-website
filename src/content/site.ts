import type { ProjectGraphicId } from "@/components/three/projectGraphics/types";

// Single source of truth for all site content.
// Everything below is PLACEHOLDER — swap in your real details here and every
// concept page updates automatically.

export type Project = {
  slug: string;
  title: string;
  kind: "dev" | "design" | "data" | "writing";
  year: string;
  blurb: string;
  tags: string[];
  href?: string;
  /** Two hex colours used for gradients / 3D panels in the concepts. */
  palette: [string, string];
  /** Optional coded motion-graphic animation rendered onto the 3D project panel. */
  graphic?: ProjectGraphicId;
};

export type Role = {
  org: string;
  title: string;
  period: string;
  summary: string;
};

export type Education = {
  school: string;
  degree: string;
  period: string;
  score: string;
  focus: string;
};

export type FreelanceClientId = "tabletalk" | "foundher" | "amrutam";

export type FreelanceClient = {
  id: FreelanceClientId;
  index: string;
  name: string;
  category: string;
  location: string;
  year: string;
  headline: string;
  tagline: string;
  summary: string;
  deliverables: string[];
  metrics: string[];
  /** [primary, accent, paper, ink] */
  palette: [string, string, string, string];
};

export type Social = { label: string; href: string; handle: string };

export const site = {
  name: "Arsh Arora",
  firstName: "Arsh",
  lastName: "Arora",
  initials: "AA",
  role: "Full-Stack Engineer · AI Systems · Designer",
  tagline: "Building reliable full-stack systems, practical AI agents, and playful interactive interfaces.",
  location: "Mohali · Chandigarh Tricity, India",
  availability: "Open to new projects if they are cool, no negotiations",
  email: "arora.arsh2006@gmail.com",

  /**
   * Particle portrait ("custom" concept).
   * Put your photo in /public (e.g. /public/me.png) and set the path here.
   * Best results: a cut-out PNG with a transparent background, or a photo on a dark, plain background.
   * Leave as null to use the built-in placeholder silhouette.
   */
  portrait: "/portrait.png" as string | null,

  /**
   * Your signature as SVG path data, one entry per pen stroke, drawn in the exact order from your handwriting video.
   * Stroke order: 0) Capital "A", 1) Diagonal crossbar flourish, 2) Cursive "rsh", 3) Cursive "rora".
   */
  signatureViewBox: "25 80 555 340",
  signature: [
    // 1. Capital A (bottom-left hook -> sharp apex -> descending right stem)
    "M 46 312 C 49 329 58 350 67 349 C 79 347 90 276 99 222 C 108 170 117 126 124 100 C 125 98 126 99 128 108 C 144 182 160 276 180 404",
    // 2. Diagonal crossbar flourish (left hook across A -> long sweeping arched tail to far right)
    "M 40 315 C 90 286 175 240 275 197 C 378 154 496 118 562 118",
    // 3. Cursive "rsh" (connected cursive r with teardrop loop -> cursive s -> tall arched h)
    "M 196 240 C 204 212 210 184 213 166 C 213 156 206 153 201 159 C 197 166 198 177 207 177 C 218 175 228 163 235 151 C 234 168 234 188 246 190 C 262 190 274 164 287 128 C 284 127 283 143 295 156 C 304 168 294 191 278 191 C 268 190 269 178 280 174 C 296 168 309 140 314 96 C 322 93 326 105 317 126 C 315 148 314 168 313 182 C 315 162 324 143 333 144 C 341 145 344 157 350 156 C 357 155 363 144 368 134",
    // 4. Cursive "rora" (starting at base of A: teardrop r -> looped o with belt -> r -> clean hollow a + tail)
    "M 185 392 C 192 366 198 336 201 316 C 200 308 193 307 191 316 C 191 326 200 328 210 322 C 220 317 224 312 228 307 C 226 326 226 347 237 348 C 248 348 257 312 263 286 C 270 268 286 264 292 279 C 297 299 287 342 271 344 C 258 344 255 315 261 300 C 268 318 285 314 305 292 C 316 279 322 270 327 265 C 328 273 335 273 334 282 C 333 290 334 296 334 300 C 352 290 366 282 369 266 C 371 246 378 234 386 234 C 376 234 369 250 369 272 C 369 284 377 286 384 279 C 390 271 392 258 392 250 C 393 264 398 276 409 274 C 422 272 434 262 444 256",
  ],

  about: [
    "Computer Science & Artificial Intelligence undergraduate at Plaksha University (2023–2027), building multi-tenant software systems, reliable concurrency-safe backends, and practical AI tooling.",
    "Across internships at Nexity Consulting and Wyndfit (DinkUp), I've shipped ERP & payroll architectures for 10,000+ employees, race-condition-free sports booking platforms, and brand-first freelance websites for local founders.",
  ],

  projects: [
    {
      slug: "amanda",
      title: "AMANDA",
      kind: "dev",
      year: "2026",
      blurb:
        "Chat-first AI HRMS for 5–20 person tech teams running on a founder's own API key (zero inference markup). Combines a provider-agnostic LLM adapter, schema-validated tool layer, deterministic rules engine, human approval flow, and audit logging.",
      tags: ["LLM Agents", "Tool Calling", "Multi-Tenant SaaS"],
      palette: ["#7c5cff", "#00e0ff"],
      graphic: "amanda",
    },
    {
      slug: "dinkup",
      title: "DinkUp",
      kind: "dev",
      year: "2026",
      blurb:
        "Hyperlocal pickleball court-booking platform for the Chandigarh tricity built at Wyndfit. Backed by atomic double-booking-proof PostgreSQL reservations, time-boxed holds, live WebSocket availability, open seat claims, and idempotent payment webhooks.",
      tags: ["NestJS", "PostgreSQL", "Redis · WebSockets"],
      palette: ["#b7f034", "#00c48c"],
      graphic: "dinkup",
    },
  ] as Project[],

  freelanceClients: [
    {
      id: "tabletalk",
      index: "01",
      name: "TableTalk",
      category: "Nightlife · Guest-List Experience",
      location: "Chandigarh Tricity",
      year: "2026",
      headline: "ARE YOU IN LOVE? — no, but I'm on the guest list.",
      tagline: "Parties across the tricity — curated tables, instant drops, zero awkwardness.",
      summary:
        "High-contrast crimson editorial mockup featuring tactile 'ADMIT ONE' perforated QR tickets (Drop 01), rotating stamp seals, and tilted TT 400 party film strips showcasing flagship tricity nights.",
      deliverables: ["Editorial Landing Mockup", "ADMIT ONE QR Ticket UI", "Custom Motion & Film Strip"],
      metrics: ["1,000+ party lovers", "13.7K IG community", "DROP 01 · Tricity"],
      palette: ["#B3140E", "#FFD447", "#FFF3E3", "#1A0606"],
    },
    {
      id: "foundher",
      index: "02",
      name: "FoundHer",
      category: "Community · Women's Social Club",
      location: "Chandigarh",
      year: "2026",
      headline: "We found her. Now, it's your turn.",
      tagline: "Chandigarh's girl-gang club — dance workshops, clay dates & café meetups.",
      summary:
        "Tactile lilac-and-cream scrapbook landing experience built around 'Come alone, leave with your girl gang' — pairing taped Polaroids, a 6-piece 'missing piece' jigsaw grid, twinkling 4-point sparkles, and 'HELLO my name is her' sticker badges.",
      deliverables: ["Scrapbook Brand Mockup", "Interactive Polaroid Grid", "Community Funnel & Copy"],
      metrics: ["Dance workshops", "Clay date crews", "Café meetups"],
      palette: ["#CDB4F0", "#FF7A6B", "#FFF7EC", "#4A1F3D"],
    },
    {
      id: "amrutam",
      index: "03",
      name: "Amrutam Sanrakshan",
      category: "CleanTech · Groundwater Engineering",
      location: "Sector 125, Mohali",
      year: "2026",
      headline: "Surplus canal water, sent underground.",
      tagline: "9-page interactive redesign prototype with hydrological calculators & strata visuals.",
      summary:
        "Complete 9-page clickable web prototype for a Mohali rainwater & canal recharge engineering firm — spotlighting the Head Rajwaha Punjab Govt. project (22 crore litres/year), DCWR & IRRMS modular shafts, a live Rooftop Recharge Calculator, and before/after site views.",
      deliverables: ["9-Page Web Prototype", "Rooftop Recharge Calculator", "DCWR / IRRMS Diagrams"],
      metrics: ["22 Crore L / year", "2,20,464 m³ recharged", "SCO 28, Mohali"],
      palette: ["#2E7D32", "#A9CFEA", "#EEF3F5", "#0F2C4C"],
    },
  ] satisfies FreelanceClient[],

  education: [
    {
      school: "Plaksha University, Mohali",
      degree: "B.Tech, Computer Science & Artificial Intelligence",
      period: "2023 — 2027",
      score: "CGPA 7.73 / 10",
      focus: "Founding Member @ GeekRoom Plaksha, Core Member @ GDSC Plaksha, Distributed Systems & Applied ML.",
    },
    {
      school: "Bhavan Vidyalaya, Chandigarh",
      degree: "Class XII · CBSE",
      period: "2023",
      score: "90.4%",
      focus: "Senior Secondary Science & Mathematics.",
    },
    {
      school: "Manav Mangal Smart School, Mohali",
      degree: "Class X · CBSE",
      period: "2021",
      score: "90.6%",
      focus: "Secondary Foundation.",
    },
  ] satisfies Education[],

  experience: [
    {
      org: "Nexity Consulting",
      title: "Software Intern",
      period: "Jun — Jul 2026",
      summary:
        "Designed and implemented end-to-end HRMS & payroll ERP modules (NestJS, Next.js, Prisma, PostgreSQL, Docker) spanning 10+ modules and 50+ REST APIs for 10,000+ employees — including fine-grained RBAC, PF/ESI/TDS payroll formulas, biometric shifts, and AI PDF policy extraction.",
    },
    {
      org: "Wyndfit (DinkUp)",
      title: "Software Engineer",
      period: "Jan — Jun 2026",
      summary:
        "Built DinkUp's concurrency-safe pickleball court booking architecture (NestJS, Prisma, PostgreSQL, Redis, BullMQ) featuring atomic slot locks, time-boxed payment holds, real-time WebSocket availability, seat claims, transactional outbox jobs, and idempotent payment webhooks.",
    },
    {
      org: "GeekRoom Plaksha",
      title: "Founding Member & Lead Designer",
      period: "Sep 2024 — Aug 2025",
      summary:
        "Led visual design and promotions for flagship campus tech workshops, organized the Gear Up hands-on robotics workshop, and contributed to Plaksha Pang Pang.",
    },
    {
      org: "GDSC Plaksha",
      title: "Core Member · Events & Design",
      period: "Sep 2023 — May 2024",
      summary:
        "Co-organized Hack Plaksha '24 competitive programming event and designed campaign assets for Frontend and Flutter workshops.",
    },
  ] satisfies Role[],

  researchProjects: [
    {
      org: "Quantitative ML",
      title: "Limit Order Book Price Movement Forecasting",
      period: "Jan — Jul 2026",
      summary:
        "Causal high-frequency LOB direction model combining DeepLOB-style CNN + LSTM + Attention (PyTorch), Optuna hyperparameter search, HMM regime conditioning, walk-forward CV, and slippage-aware strategy backtesting.",
    },
    {
      org: "Applied Time-Series",
      title: "Energy Demand Forecasting with Real-Time News Signals",
      period: "Jan — May 2025",
      summary:
        "Day-ahead multi-step electricity load predictor built with a causal PyTorch Transformer fusing NOAA meteorological telemetry and FinBERT sentiment embeddings.",
    },
  ] satisfies Role[],

  achievements: [
    "2nd Rank · Code Clash, GeeksforGeeks Chapter @ Plaksha",
    "2nd Rank · National Abacus Competition (CHALLENGERS)",
    "1st Position · District-Level U-14 Chess Championship, Mohali",
  ],

  skills: {
    Languages: ["Python", "TypeScript", "JavaScript", "C++", "SQL"],
    "Backend & Web": ["NestJS", "Next.js", "Node.js", "React", "Prisma", "PostgreSQL", "Redis", "REST APIs", "RBAC"],
    "ML & AI": ["PyTorch", "TensorFlow", "Transformers", "LLM Agents", "XGBoost", "Scikit-learn", "PPO · HMMs"],
    "Systems & Tools": ["Docker", "Linux", "Git", "CI/CD", "System Design", "Three.js"],
  } as Record<string, string[]>,

  socials: [
    { label: "GitHub", href: "https://github.com/arora001", handle: "@arora001" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/arsh-arora2006", handle: "/in/arsh-arora2006" },
    { label: "X / Twitter", href: "https://x.com/Arora_Arsh2006", handle: "@Arora_Arsh2006" },
  ] satisfies Social[],
};

export type Site = typeof site;
