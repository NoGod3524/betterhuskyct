import { isRecord } from "./is-record.ts";
import { isMaterialKey, type MaterialFileRef, type MaterialsIndex, type StoredFile } from "./materials.ts";

export const SYLLABUS_BYTES = 5 * 1024 * 1024;

/** A slide deck or a scan is left alone. */
export type ReadableFormat = "pdf" | "docx" | "text" | "html";

export function formatOf(name: string, type: string): ReadableFormat | null {
  const lower = name.toLowerCase();
  if (type === "application/pdf" || lower.endsWith(".pdf")) return "pdf";
  if (type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || lower.endsWith(".docx")) {
    return "docx";
  }
  if (type === "text/html" || /\.html?$/.test(lower)) return "html";
  if (type === "text/plain" || /\.(txt|md)$/.test(lower)) return "text";
  return null;
}

/**
 * How much a file's name and folder say it is the syllabus (2) or the course's
 * schedule (1), or 0 for neither. A schedule is worth reading too: it is where
 * the exam dates often are when the syllabus only has the policies.
 */
export function syllabusScore(file: Pick<MaterialFileRef, "path" | "title">, name: string): number {
  const own = `${file.title} ${name}`;
  if (/\b(template|sample|example|rubric)\b/i.test(own)) return 0;
  if (/syllab|course\s*(outline|information|info)\b|课程大纲|教学大纲/i.test(own)) return 2;
  if (/\b(schedule|calendar|course\s*plan|timeline)\b|日程|安排/i.test(own)) return 1;
  // A file in a folder called "Syllabus" counts as one, a little less surely.
  if (file.path.some((part) => /syllab/i.test(part))) return 1;
  return 0;
}

export function remoteMaterial(key: unknown): key is string {
  if (!isMaterialKey(key) || !key.startsWith("https://")) return false;
  const url = new URL(key);
  return url.pathname.startsWith("/bbcswebdav/") && !/%(?:2e|2f|5c)/i.test(url.pathname);
}

export function listedMaterial(index: MaterialsIndex | null, key: unknown) {
  if (!remoteMaterial(key)) return;
  for (const course of index?.courses ?? []) {
    const file = course.files.find((item) => item.key === key);
    if (file) return file;
  }
}

export function syllabusRefs(index: MaterialsIndex | null): MaterialFileRef[] {
  const selected = new Map<string, MaterialFileRef>();
  for (const course of index?.courses ?? []) {
    const file = course.files.find((item) => remoteMaterial(item.key) && syllabusScore(item, "") === 2);
    if (file) selected.set(file.key, file);
  }
  return [...selected.values()];
}

type Transfer = { key: string; name: string; type: string; size: number; data: string };
type Result = { ok: true; file: Transfer } | { ok: false; reason: "signedout" | "too-large" | "failed" };

function fileName(title: string, type: string) {
  const safe = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 245);
  const format = formatOf("", type);
  return format && !/\.[a-z0-9]{2,5}$/i.test(safe) ? safe + "." + (format === "text" ? "txt" : format) : safe;
}

function encode(bytes: Uint8Array): string {
  const blocks: string[] = [];
  for (let i = 0; i < bytes.length; i += 24576) {
    blocks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  }
  return blocks.join("");
}

/** Keep the network response and redirect URL in the extension. Await each chunk before reading more. */
export async function readMaterial(
  ref: MaterialFileRef, limit: number, fetcher: typeof fetch = fetch, send?: (data: string) => Promise<void>,
): Promise<Result> {
  if (!remoteMaterial(ref.key)) return { ok: false, reason: "failed" };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), send ? 180_000 : 25_000);
  try {
    const response = await fetcher(ref.key, { credentials: "include", cache: "no-store", signal: controller.signal });
    if (response.status === 401) return { ok: false, reason: "signedout" };
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() || "application/octet-stream";
    if (response.status !== 200 || !response.body || type.length > 200 || /html/.test(type)) return { ok: false, reason: "failed" };
    if (Number(response.headers.get("content-length")) > limit) return { ok: false, reason: "too-large" };
    const reader = response.body.getReader();
    const buffer = new Uint8Array(send ? 768 * 1024 : limit);
    let size = 0, used = 0;
    const looksLikePage = () => /^\s*<(?:!doctype\s+html|html|head|body)\b/i.test(new TextDecoder().decode(buffer.subarray(0, 512)));
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > limit) return { ok: false, reason: "too-large" };
      for (let offset = 0; offset < value.length;) {
        if (send && used === buffer.length) {
          if (size === used && looksLikePage()) return { ok: false, reason: "failed" };
          await send(encode(buffer));
          used = 0;
        }
        const n = Math.min(buffer.length - used, value.length - offset);
        buffer.set(value.subarray(offset, offset + n), used);
        offset += n;
        used += n;
        size += n;
      }
    }
    if (!size || (size === used && looksLikePage())) return { ok: false, reason: "failed" };
    return { ok: true, file: { key: ref.key, type, size, name: fileName(ref.title, type), data: encode(buffer.subarray(0, used)) } };
  } catch {
    return { ok: false, reason: "failed" };
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

export function unpackMaterial(value: unknown, ref: MaterialFileRef, limit: number): StoredFile | null {
  if (!isRecord(value) || value.key !== ref.key || !remoteMaterial(ref.key) ||
      typeof value.type !== "string" || value.type.length > 200 || /html/i.test(value.type)) return null;
  try {
    let blob: Blob;
    if (value.blob instanceof Blob) {
      if (value.blob.type !== value.type) return null;
      blob = value.blob;
    } else {
      if (typeof value.data !== "string" || value.data.length > Math.ceil(SYLLABUS_BYTES / 3) * 4) return null;
      const decoded = atob(value.data);
      const bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
      blob = new Blob([bytes], { type: value.type });
    }
    if (!blob.size || blob.size > limit || (value.size !== undefined && value.size !== blob.size)) return null;
    return { key: ref.key, name: fileName(ref.title, value.type), type: blob.type, blob, size: blob.size, savedAt: new Date().toISOString() };
  } catch { return null; }
}
