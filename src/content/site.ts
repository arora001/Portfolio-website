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
   * Your signature as SVG path data, one entry per pen stroke, drawn in this order behind the portrait.
   * Traced by hand from your signed sample. `signatureViewBox` is the coordinate space the paths use.
   */
  signatureViewBox: "130 40 860 560",
  signature: [
    // A: left loop, rising diagonal, right leg dropping into "Arora"
    "M160 335 C160 400 162 470 172 505 C180 525 198 520 215 495 C255 425 290 330 330 245 C358 180 382 120 402 72 C398 160 388 260 375 350 C365 430 352 510 342 572 C360 530 385 470 408 415",
    // r s h
    "M455 300 C462 250 470 200 478 160 C486 140 505 135 522 148",
    "M582 148 C562 158 566 184 584 195 C604 208 600 240 570 242",
    "M652 95 C648 150 643 200 638 242",
    "M712 55 C710 120 706 185 702 245 C712 200 735 160 760 168 C778 175 776 215 790 210",
    // r o r a
    "M400 420 C415 400 440 398 458 410",
    "M520 445 C495 455 492 530 512 560 C530 580 560 550 558 500 C556 465 535 448 520 445",
    "M565 455 C580 430 605 425 625 440",
    "M700 450 C670 455 650 490 660 510 C672 525 700 505 712 470 C712 500 730 505 760 490 C790 475 820 455 848 445",
    // the long flourish
    "M152 380 C250 360 360 345 460 318 C600 282 760 230 960 142",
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
