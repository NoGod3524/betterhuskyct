import type { Metadata } from "next";
import { Suspense } from "react";
import { TermBrowser } from "@/components/term-picker";

import { CoursesSection } from "@/components/courses-section";

export const metadata: Metadata = {
  title: "Courses · BetterHuskyCT",
  description: "Every course, with what is new and what is due next in each.",
};

export default function CoursesPage() {
  return <Suspense><TermBrowser><CoursesSection /></TermBrowser></Suspense>;
}
