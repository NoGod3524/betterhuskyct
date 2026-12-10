import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { POST } from "../src/app/api/announcements/summarize/route.ts";

/**
 * The summarise endpoint, called the way Next calls it: with a Request.
 *
 * Both providers are replaced by a stubbed global `fetch`, which is what the
 * endpoint uses upstream. The rate limiter and the summary cache outlive a
 * single test, so every test uses its own client address and its own course.
 */
const realFetch = globalThis.fetch;
const KEYS = ["ZAI_API_KEY", "GEMINI_API_KEY"] as const;
const realKeys = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
let address = 0;
let course = 0;
let serverLog: ReturnType<typeof mock.method>;

beforeEach(() => {
  process.env.ZAI_API_KEY = "zai-secret-123";
  process.env.GEMINI_API_KEY = "gemini-secret-456";
  serverLog = mock.method(console, "error", () => {});
  course += 1;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  mock.restoreAll();
  for (const key of KEYS) {
    if (realKeys[key] === undefined) delete process.env[key];
    else process.env[key] = realKeys[key];
  }
});

const SECRET_BODY = "Midterm 2 moves to Tuesday Oct 14, MSB 411.";

function payload() {
  return {
    courseLabel: `MATH ${1000 + course}`,
    locale: "en",
    announcements: [{ title: "Midterm 2 moved", body: SECRET_BODY, posted: "Posted Sep 24" }],
  };
}

function call(body: unknown, options: { ip?: string; country?: string } = {}) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-real-ip": options.ip ?? `198.51.100.${++address}`,
  };
  if (options.country) headers["x-vercel-ip-country"] = options.country;
  return POST(
    new Request("http://localhost/api/announcements/summarize", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

/** Replaces both providers; each answers from its list in turn, the last repeating. */
function stubUpstream(answers: { glm?: Array<() => Response>; gemini?: Array<() => Response> }) {
  const calls: Array<{ provider: "glm" | "gemini"; auth: string }> = [];
  const counts = { glm: 0, gemini: 0 };
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const provider = String(url).includes("z.ai") ? "glm" : "gemini";
    calls.push({ provider, auth: (init.headers as Record<string, string>).Authorization });
    const list = answers[provider] ?? [() => new Response("{}", { status: 500 })];
    return list[Math.min(counts[provider]++, list.length - 1)]();
  }) as typeof fetch;
  return calls;
}

const says = (content: string, finish_reason = "stop") => () =>
  Response.json({ choices: [{ message: { role: "assistant", content }, finish_reason }] });
const busy = () => new Response("{}", { status: 429 });

test("with no key at all the endpoint says it is not set up, and calls nobody", async () => {
  delete process.env.ZAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const calls = stubUpstream({ glm: [says("- unused")] });

  const response = await call(payload());

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { problem: "not-configured" });
  assert.equal(calls.length, 0);
});

test("a malformed request is refused before anything is sent", async () => {
  const calls = stubUpstream({ glm: [says("- unused")] });
  const valid = payload();

  for (const body of [
    "{not json",
    { ...valid, announcements: [] },
    { ...valid, locale: "fr" },
    { ...valid, announcements: [{ title: "x".repeat(201), body: "", posted: null }] },
    { ...valid, announcements: Array.from({ length: 41 }, () => valid.announcements[0]) },
  ]) {
    const response = await call(body);
    assert.equal(response.status, 400, `accepted ${JSON.stringify(body).slice(0, 60)}`);
  }
  assert.equal(calls.length, 0);
});

test("GLM's summary comes back named as GLM's, and no key comes back with it", async () => {
  const calls = stubUpstream({ glm: [says("- Midterm 2 moves to Tue Oct 14.")] });

  const response = await call(payload());
  const text = await response.text();

  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(text), { summary: "- Midterm 2 moves to Tue Oct 14.", provider: "glm" });
  assert.ok(!text.includes("secret"), "an API key reached the page");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(calls[0].auth, "Bearer zai-secret-123");
});

test("a busy GLM is covered by Gemini, and the page is told which wrote it", async () => {
  const calls = stubUpstream({ glm: [busy], gemini: [says("- From Gemini.")] });

  const response = await call(payload());

  assert.deepEqual(await response.json(), { summary: "- From Gemini.", provider: "gemini" });
  assert.deepEqual(calls.map((c) => c.provider), ["glm", "gemini"]);
});

test("a reader in the EEA is not passed to Gemini's free tier", async () => {
  const calls = stubUpstream({ glm: [busy], gemini: [says("- must not be used")] });

  const response = await call(payload(), { country: "DE" });

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { problem: "busy" });
  assert.ok(calls.every((c) => c.provider === "glm"), "Gemini was called for a reader in Germany");
});

test("the same announcements are summarised once and shared, without counting against anyone", async () => {
  const calls = stubUpstream({ glm: [says("- Shared summary.")] });
  const body = payload();
  const ip = "203.0.113.50";

  const first = await call(body, { ip });
  assert.equal(first.status, 200);
  // Past the per-person limit of six: cached answers must not be rationed.
  for (let index = 0; index < 8; index += 1) {
    const again = await call(body, { ip });
    assert.equal(again.status, 200, "a cached answer was rate-limited");
    assert.deepEqual(await again.json(), { summary: "- Shared summary.", provider: "glm" });
  }
  // A classmate elsewhere gets it too.
  assert.equal((await call(body)).status, 200);
  assert.equal(calls.length, 1, "the model was asked more than once for the same announcements");
});

test("a cached Gemini summary is not handed to a reader Gemini's terms exclude", async () => {
  const calls = stubUpstream({ glm: [busy, says("- GLM for the German reader.")], gemini: [says("- From Gemini.")] });
  const body = payload();

  assert.equal((await (await call(body)).json()).provider, "gemini");
  const german = await (await call(body, { country: "DE" })).json();

  assert.deepEqual(german, { summary: "- GLM for the German reader.", provider: "glm" });
  assert.deepEqual(calls.map((c) => c.provider), ["glm", "gemini", "glm"]);
});

test("the provider's content filter is reported as refused", async () => {
  stubUpstream({ glm: [says("", "sensitive")], gemini: [says("", "content_filter")] });

  const response = await call(payload());

  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), { problem: "refused" });
});

test("failures are logged by provider and status only, never with announcements or keys", async () => {
  stubUpstream({
    glm: [() => new Response("upstream exploded", { status: 500 })],
    gemini: [() => new Response("also exploded", { status: 503 })],
  });

  const response = await call(payload());

  assert.equal(response.status, 502);
  const logged = serverLog.mock.calls.map((entry) => entry.arguments);
  assert.equal(logged.length, 2, "each provider's failure should be logged once");
  const everything = JSON.stringify(logged);
  assert.match(everything, /"provider":"glm".*"status":500/);
  assert.ok(!everything.includes(SECRET_BODY), "announcement text reached the server log");
  assert.ok(!everything.includes("secret"), "a key reached the server log");
});

test("one person asking for many different summaries is slowed down", async () => {
  stubUpstream({ glm: [says("- ok")] });
  const ip = "203.0.113.77";

  for (let index = 0; index < 6; index += 1) {
    course += 1;
    assert.equal((await call(payload(), { ip })).status, 200);
  }
  course += 1;
  const response = await call(payload(), { ip });

  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), { problem: "rate-limited" });
  assert.ok(response.headers.get("Retry-After"));
});

test("concurrent matching readers share one provider request", async () => {
  const started = Promise.withResolvers<void>();
  const answer = Promise.withResolvers<Response>();
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    started.resolve();
    return answer.promise;
  };
  const body = payload();
  const first = call(body, { country: "US" });
  await started.promise;
  const second = call(body, { country: "CA" });
  await setImmediate();
  answer.resolve(says("- Joint summary.")());

  for (const response of await Promise.all([first, second])) {
    assert.deepEqual(await response.json(), { summary: "- Joint summary.", provider: "glm" });
  }
  assert.equal(calls, 1);
});

test("a restricted reader cannot join a flight that may use Gemini", async () => {
  const geminiStarted = Promise.withResolvers<void>();
  const geminiAnswer = Promise.withResolvers<Response>();
  let glmCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes("z.ai")) return ++glmCalls === 1 ? busy() : says("- Eligible summary.")();
    geminiStarted.resolve();
    return geminiAnswer.promise;
  };
  const body = payload();
  const usa = call(body, { country: "US" });
  await geminiStarted.promise;
  const germany = call(body, { country: "DE" });
  await setImmediate();
  geminiAnswer.resolve(says("- Gemini summary.")());

  assert.equal((await (await usa).json()).provider, "gemini");
  assert.deepEqual(await (await germany).json(), { summary: "- Eligible summary.", provider: "glm" });
});

test("expired successful entries are refetched", async () => {
  let now = Date.now();
  mock.method(Date, "now", () => now);
  const calls = stubUpstream({ glm: [says("- First."), says("- Refreshed.")] });
  const body = payload();

  assert.equal((await (await call(body)).json()).summary, "- First.");
  now += 6 * 60 * 60 * 1000 + 1;
  assert.equal((await (await call(body)).json()).summary, "- Refreshed.");
  assert.equal(calls.length, 2);
});

test("the summary cap counts UTF-8 bytes before any model work", async () => {
  const calls = stubUpstream({ glm: [says("- unused")] });
  const response = await call(JSON.stringify("课".repeat(40_000)));
  assert.equal(response.status, 413);
  assert.equal(calls.length, 0);
});
