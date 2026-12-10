import assert from "node:assert/strict";
import { test } from "node:test";

import { POST } from "../src/app/api/calendar/import/route.ts";
import { parseCalendarImportResult } from "../src/lib/calendar-types.ts";

let client = 0;
function request(body: BodyInit, headers: Record<string, string> = {}) {
  const init: RequestInit & { duplex: "half" } = {
    body,
    headers: { "content-type": "application/json", "x-real-ip": `192.0.2.${++client}`, ...headers },
    method: "POST",
    duplex: "half",
  };
  return new Request("https://study.example/api/calendar/import", init);
}

const empty = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n";

test("files use the same private calendar response contract as feeds", async () => {
  const due = new Date(Date.now() + 86_400_000).toISOString();
  const time = due.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "X-WR-CALNAME:Practice", "BEGIN:VEVENT",
    "UID:practice-1", `DTSTART:${time}`, "SUMMARY:[MATH 1070Q] Worksheet", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const response = await POST(request(JSON.stringify({ ics })));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const calendar = parseCalendarImportResult(await response.json());
  assert.ok(calendar);
  assert.equal(calendar.calendarName, "Practice");
  assert.equal(calendar.events.length, 1);
  assert.equal(calendar.events[0].course, "MATH 1070Q");
  assert.equal(calendar.events[0].title, "Worksheet");
});

test("a valid empty feed can clear a cache, but non-calendar text cannot", async () => {
  const valid = await POST(request(JSON.stringify({ ics: empty })));
  assert.equal(valid.status, 200);
  assert.deepEqual((await valid.json()).events, []);

  const invalid = await POST(request(JSON.stringify({ ics: "BEGIN:VCALENDAR\nCalendar fragment" })));
  assert.equal(invalid.status, 422);
  assert.equal(invalid.headers.get("cache-control"), "no-store");
});

test("syntax and schema errors are client errors with a displayable message", async () => {
  for (const input of ["{", "null", "[]", JSON.stringify({ url: "not-a-link" })]) {
    const response = await POST(request(input));
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, "string");
  }
});

test("cross-site browser requests are refused before importing", async () => {
  const response = await POST(request(JSON.stringify({ ics: empty }), { "sec-fetch-site": "cross-site" }));
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("a declared or streamed body over the byte limit is refused", async () => {
  const declared = await POST(request("{}", { "content-length": "2000000" }));
  assert.equal(declared.status, 413);

  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) { controller.enqueue(new Uint8Array(1024 * 1024)); },
    cancel() { cancelled = true; },
  });
  assert.equal((await POST(request(stream))).status, 413);
  assert.equal(cancelled, true);
});

test("the import limit returns a Retry-After header", async () => {
  const headers = { "x-real-ip": "198.51.100.21" };
  for (let n = 0; n < 10; n++) assert.equal((await POST(request("{}", headers))).status, 400);
  const response = await POST(request("{}", headers));
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get("retry-after")) > 0);
  assert.equal(response.headers.get("cache-control"), "no-store");
});
