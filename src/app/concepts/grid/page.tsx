import type { Metadata } from "next";
import ConceptNav from "@/components/ConceptNav";
import GridConcept from "./GridConcept";

export const metadata: Metadata = { title: "Concept · Grid" };

export default function Page() {
  return (
    <>
      <GridConcept />
      <ConceptNav />
    </>
  );
}
