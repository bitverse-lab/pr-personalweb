import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Unknown URLs land here so the 404 renders inside the public layout (and its stylesheet).
// With no app/not-found.tsx at the root, Next would otherwise show its own unstyled page.
export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function Missing() {
  notFound();
}
