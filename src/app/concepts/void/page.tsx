import type { Metadata } from "next";
import ConceptNav from "@/components/ConceptNav";
import VoidConcept from "./VoidConcept";

export const metadata: Metadata = { title: "Concept · Void" };

export default function Page() {
  return (
    <>
      <VoidConcept />
      <ConceptNav />
    </>
  );
}
