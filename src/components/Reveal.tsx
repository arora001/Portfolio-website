"use client";

import { motion } from "framer-motion";

type Props = {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  /** Animate by "word" or "char". */
  by?: "word" | "char";
  delay?: number;
  stagger?: number;
};

/** Masked slide-up text reveal, triggered when scrolled into view. */
export default function Reveal({
  text,
  as = "span",
  className = "",
  by = "word",
  delay = 0,
  stagger,
}: Props) {
  const Tag = motion[as];
  const parts = by === "word" ? text.split(" ") : Array.from(text);
  const step = stagger ?? (by === "word" ? 0.06 : 0.025);

  return (
    <Tag
      className={className}
      aria-label={text}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ staggerChildren: step, delayChildren: delay }}
    >
      {parts.map((part, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <motion.span
            className="inline-block"
            variants={{
              hidden: { y: "110%", rotate: 6 },
              show: { y: "0%", rotate: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
            }}
          >
            {part === " " ? " " : part}
          </motion.span>
          {by === "word" && i < parts.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
