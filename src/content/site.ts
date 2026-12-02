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
};

export type Role = {
  org: string;
  title: string;
  period: string;
  summary: string;
};

export type Social = { label: string; href: string; handle: string };

export const site = {
  name: "Arsh Arora",
  firstName: "Arsh",
  lastName: "Arora",
  initials: "AA",
  role: "Developer · Designer · Data tinkerer · Engineer",
  tagline: "I build things that live somewhere between code, pixels, feelings and data.",
  location: "Somewhere, Earth",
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
    "Placeholder bio. Two or three sentences about who you are, what you care about and the kind of problems you like chewing on.",
    "A second paragraph for the human bit — what you do when you're not shipping, what you're learning right now, what gets you out of bed.",
  ],

  projects: [
    {
      slug: "project-one",
      title: "Project One",
      kind: "dev",
      year: "2026",
      blurb: "A full-stack product you shipped. One line on the problem, one on the outcome.",
      tags: ["Next.js", "Postgres", "Realtime"],
      palette: ["#7c5cff", "#00e0ff"],
    },
    {
      slug: "project-two",
      title: "Project Two",
      kind: "data",
      year: "2026",
      blurb: "An ML / data project. What you modelled, what you learned, the number that moved.",
      tags: ["Python", "PyTorch", "Viz"],
      palette: ["#ff4d6d", "#ffb347"],
    },
    {
      slug: "project-three",
      title: "Project Three",
      kind: "design",
      year: "2025",
      blurb: "A design / UX case study. The messy before, the clear after.",
      tags: ["Figma", "Motion", "Research"],
      palette: ["#c6ff3a", "#00c48c"],
    },
    {
      slug: "project-four",
      title: "Project Four",
      kind: "writing",
      year: "2025",
      blurb: "A piece of writing, talk or open-source thing people actually used.",
      tags: ["Open source", "Talk", "Blog"],
      palette: ["#ff7ae0", "#5a8cff"],
    },
  ] as Project[],

  experience: [
    {
      org: "Company A",
      title: "Role title",
      period: "2025 — Now",
      summary: "What you own, what you shipped, the impact in one line.",
    },
    {
      org: "Company B",
      title: "Role title",
      period: "2023 — 2025",
      summary: "What you own, what you shipped, the impact in one line.",
    },
    {
      org: "University",
      title: "Degree, Major",
      period: "2019 — 2023",
      summary: "Focus areas, a standout project or award.",
    },
  ] satisfies Role[],

  skills: {
    Build: ["TypeScript", "React", "Next.js", "Node", "Python", "SQL"],
    Design: ["Figma", "Motion", "Design systems", "Prototyping"],
    Data: ["PyTorch", "Pandas", "LLMs", "Visualisation"],
    Tools: ["Git", "Docker", "Three.js", "Vercel"],
  } as Record<string, string[]>,

  socials: [
    { label: "GitHub", href: "https://github.com/", handle: "@yourhandle" },
    { label: "LinkedIn", href: "https://linkedin.com/", handle: "/in/yourname" },
    { label: "X / Twitter", href: "https://x.com/", handle: "@yourhandle" },
    { label: "Read.cv", href: "https://read.cv/", handle: "yourname" },
  ] satisfies Social[],
};

export type Site = typeof site;
