import type { Metadata } from "next";
import ConceptNav from "@/components/ConceptNav";
import CustomConcept from "./CustomConcept";

export const metadata: Metadata = { title: "Concept · Custom" };

export default function Page() {
  return (
    <>
      <CustomConcept />
      <ConceptNav />
    </>
  );
}
