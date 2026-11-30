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
  name: "Your Name",
  firstName: "Your",
  lastName: "Name",
  initials: "YN",
  role: "Developer · Designer · Data tinkerer",
  tagline: "I build things that live somewhere between code, pixels and data.",
  location: "Somewhere, Earth",
  availability: "Open to new projects",
  email: "hello@example.com",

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
