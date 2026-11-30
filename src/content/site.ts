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
  portrait: null as string | null,

  /**
   * Your signature as SVG path data, drawn stroke by stroke behind the portrait.
   * To use your own: sign on paper or an iPad, trace or vectorise it (Figma, Illustrator, any SVG tool),
   * then paste each stroke's `d` attribute here. The coordinate space is a 1200 × 500 viewBox.
   */
  signature: [
    "M30 420 C160 380 330 300 470 250 C520 232 540 200 520 150 C500 100 450 110 455 170 C462 260 520 330 560 300 C600 270 600 190 640 180 C680 170 690 260 730 270 C770 280 790 160 830 150 C870 140 880 240 920 230 C980 215 1050 120 1170 60",
    "M300 40 C312 160 302 320 288 480",
    "M110 470 C400 440 800 432 1110 372",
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
