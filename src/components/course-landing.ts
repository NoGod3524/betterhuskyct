"use client";

import { useSyncExternalStore } from "react";

export function courseHref(path: "/grades" | "/materials", id: string, section?: "syllabus"): string {
  const fragment = new URLSearchParams({ course: id });
  if (section) fragment.set("section", section);
  return `${path}#${fragment}`;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

export function useCourseLanding(field: "course" | "section" = "course"): string | null {
  return useSyncExternalStore(subscribe, () => new URLSearchParams(window.location.hash.slice(1)).get(field), () => null);
}
