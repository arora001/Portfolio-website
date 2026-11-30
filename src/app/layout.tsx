import type { Metadata } from "next";
import { Anton, Instrument_Serif, JetBrains_Mono, Space_Grotesk, Unbounded } from "next/font/google";
import { site } from "@/content/site";
import SmoothScroll from "@/components/SmoothScroll";
import Cursor from "@/components/Cursor";
import Grain from "@/components/Grain";
import "./globals.css";

const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });
// Concept-specific display faces: don't preload, each is only used on one route.
const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"], preload: false });
const serif = Instrument_Serif({
  variable: "--font-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  preload: false,
});
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s — ${site.name}` },
  description: site.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${grotesk.variable} ${mono.variable} ${anton.variable} ${serif.variable} ${unbounded.variable} antialiased`}
    >
      <body className="min-h-dvh">
        <SmoothScroll>{children}</SmoothScroll>
        <Grain />
        <Cursor />
      </body>
    </html>
  );
}
