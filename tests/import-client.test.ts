import assert from "node:assert/strict";
import test from "node:test";

import {
  IMPORT_ENDPOINT,
  requestCalendarImport,
  type ImportMessages,
} from "../src/lib/import-client.ts";

const MESSAGES: ImportMessages = {
  unavailable: "The import service could not be reached.",
  failed: "The calendar could not be imported.",
};

const CALENDAR = { calendarName: "MATH 1070Q", importedAt: "2026-09-24T12:00:00.000Z", events: [] };

/** A `fetch` that answers every call with the same response, and records it. */
function answering(make: () => Response) {
  const calls: Array<{ input: string; init: RequestInit }> = [];
  const fetchImpl = async (input: string, init: RequestInit) => {
    calls.push({ input, init });
    return make();
  };
  return { fetchImpl, calls };
}

test("a successful import returns the endpoint's calendar", async () => {
  const { fetchImpl, calls } = answering(() => Response.json(CALENDAR));

  const result = await requestCalendarImport({ url: "https://example.edu/a.ics" }, MESSAGES, fetchImpl);

  assert.deepEqual(result, CALENDAR);
  assert.equal(calls[0].input, IMPORT_ENDPOINT);
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { url: "https://example.edu/a.ics" });
});

test("a platform error page reads as a sentence, not as the JSON parser", async () => {
  // What a hosting timeout actually returns: HTML with a 504. Parsing it used
  // to put "Unexpected token '<'" in front of the reader.
  const { fetchImpl } = answering(
    () => new Response("<!doctype html><title>504</title>", { status: 504, headers: { "content-type": "text/html" } }),
  );

  await assert.rejects(requestCalendarImport({ ics: "BEGIN:VCALENDAR" }, MESSAGES, fetchImpl), {
    message: MESSAGES.unavailable,
  });
});

test("no connection at all reads as the same sentence", async () => {
  const fetchImpl = async (): Promise<Response> => {
    throw new TypeError("Failed to fetch");
  };

  await assert.rejects(requestCalendarImport({ url: "https://example.edu/a.ics" }, MESSAGES, fetchImpl), {
    message: MESSAGES.unavailable,
  });
});

test("the endpoint's own error message is passed through untouched", async () => {
  const { fetchImpl } = answering(() =>
    Response.json({ error: "The calendar server returned an error (404)." }, { status: 400 }),
  );

  await assert.rejects(requestCalendarImport({ url: "https://example.edu/a.ics" }, MESSAGES, fetchImpl), {
    message: "The calendar server returned an error (404).",
  });
});

test("an error with no message of its own falls back to the caller's wording", async () => {
  const { fetchImpl } = answering(() => Response.json({}, { status: 422 }));

  await assert.rejects(requestCalendarImport({ url: "https://example.edu/a.ics" }, MESSAGES, fetchImpl), {
    message: MESSAGES.failed,
  });
});

test("successful HTTP responses must match the calendar data contract", async () => {
  const task = {
    id: "worksheet", title: "Worksheet", course: null, start: CALENDAR.importedAt,
    dateKey: null, end: null, allDay: false, location: null,
  };
  for (const body of [
    null, [], { ...CALENDAR, importedAt: "tomorrow" }, { ...CALENDAR, events: {} }, { ...CALENDAR, calendarName: 12 },
    { ...CALENDAR, events: [{ ...task, start: "" }] },
    { ...CALENDAR, events: [{ ...task, allDay: true, dateKey: "2026-02-30" }] },
    { ...CALENDAR, events: [{ ...task, kind: "other" }] },
  ]) {
    await assert.rejects(requestCalendarImport({ ics: "calendar" }, MESSAGES, async () => Response.json(body)), {
      message: MESSAGES.unavailable,
    });
  }
  const legacy = { ...CALENDAR, events: [task] };
  assert.deepEqual(await requestCalendarImport({ ics: "calendar" }, MESSAGES, async () => Response.json(legacy)), legacy);
});

test("a non-object or non-string error detail falls back to the localized message", async () => {
  for (const body of [null, [], { error: {} }, { error: " " }]) {
    await assert.rejects(requestCalendarImport({ ics: "calendar" }, MESSAGES, async () => Response.json(body, { status: 502 })), {
      message: MESSAGES.failed,
    });
  }
});
