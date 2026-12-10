import type { Metadata } from "next";

import { CoursesSection } from "@/components/courses-section";

export const metadata: Metadata = {
  title: "Courses · BetterHuskyCT",
  description: "Your courses, assignment deadlines, grades and materials in one view.",
};

export default function CoursesPage() {
  return <CoursesSection />;
}
