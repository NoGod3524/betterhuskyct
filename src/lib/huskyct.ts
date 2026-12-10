export const HUSKYCT_ORIGINS: ReadonlySet<string> = new Set(["https://lms.uconn.edu", "https://huskyct.uconn.edu"]);

export function isHuskyctId(value: unknown): value is string {
  return typeof value === "string" && /^_\d+_\d+$/.test(value);
}
