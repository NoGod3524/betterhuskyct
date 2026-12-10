type JsonBody =
  | { kind: "json"; value: unknown }
  | { kind: "invalid" | "too-large" };

export function isCrossSiteRequest(request: Request): boolean {
  return request.headers.get("sec-fetch-site") === "cross-site";
}

/** Enforce the limit as bytes arrive, including bodies without a Content-Length. */
export async function readJsonBody(request: Request, limit: number): Promise<JsonBody> {
  if (Number(request.headers.get("content-length")) > limit) return { kind: "too-large" };
  if (!request.body || request.bodyUsed || request.body.locked) return { kind: "invalid" };

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => undefined);
        return { kind: "too-large" };
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return { kind: "json", value: JSON.parse(text + decoder.decode()) as unknown };
  } catch {
    return { kind: "invalid" };
  } finally {
    reader.releaseLock();
  }
}
