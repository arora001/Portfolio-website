import type { Metadata } from "next";
import ConceptNav from "@/components/ConceptNav";
import OrbitConcept from "./OrbitConcept";

export const metadata: Metadata = { title: "Concept · Orbit" };

export default function Page() {
  return (
    <>
      <OrbitConcept />
      <ConceptNav />
    </>
  );
}
