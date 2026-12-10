import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

/**
 * The service worker, run for real against an in-memory Cache API.
 *
 * `public/sw.js` is plain script with no imports, so it can be evaluated with
 * stand-ins for `self`, `caches` and `fetch`, and driven by dispatching the
 * events a browser would. That checks what it *does* — which page comes back
 * offline — rather than what its source says.
 */
const ORIGIN = "http://localhost:3000";
const SOURCE = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

type Listener = (event: Record<string, unknown>) => void;

function loadWorker(pages: Record<string, number>, options: { headers?: Record<string, string>; failWrites?: boolean } = {}) {
  const store = new Map<string, Map<string, string>>();
  const keyOf = (key: string | { url: string }) =>
    new URL(typeof key === "string" ? key : key.url, ORIGIN).pathname;

  const cacheFor = (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const entries = store.get(name)!;
    return {
      put: async (key: string, response: Response) => {
        if (options.failWrites) throw new Error("Cache quota");
        entries.set(keyOf(key), await response.text());
      },
      match: async (key: string) =>
        entries.has(keyOf(key)) ? new Response(entries.get(keyOf(key))) : undefined,
      addAll: async (keys: string[]) => {
        for (const key of keys) entries.set(keyOf(key), `${keyOf(key)} page`);
      },
    };
  };

  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
  };

  const network = { online: true };
  const fetch = async (request: { url: string }) => {
    if (!network.online) throw new TypeError("offline");
    const path = new URL(request.url).pathname;
    return new Response(`${path} page`, { status: pages[path] ?? 404, headers: options.headers });
  };

  const listeners: Record<string, Listener> = {};
  const self = {
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
    location: { origin: ORIGIN },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(SOURCE, { self, caches, fetch, URL, Promise, Response });

  async function fire(type: string, extra: Record<string, unknown> = {}) {
    let response: Promise<unknown> | undefined;
    const lifetime: Promise<unknown>[] = [];
    listeners[type]({
      ...extra,
      waitUntil: (value: Promise<unknown>) => lifetime.push(value),
      respondWith: (value: Promise<unknown>) => { response = value; },
    });
    const result = await response;
    await Promise.all(lifetime);
    return result;
  }

  async function page(path: string): Promise<Response> {
    return (await fire("fetch", {
      request: { method: "GET", mode: "navigate", url: ORIGIN + path },
    })) as Response;
  }

  return { store, network, fire, page, navigate: async (path: string) => (await page(path)).text() };
}

test("offline, each route gets its own page back", async () => {
  const worker = loadWorker({ "/": 200, "/plan": 200, "/tasks": 200 });
  await worker.fire("install");
  await worker.fire("activate");

  for (const path of ["/", "/plan", "/tasks"]) await worker.navigate(path);
  worker.network.online = false;

  // Every route used to be stored under "/", so this returned "/tasks page"
  // — whichever was visited last — for all three.
  assert.equal(await worker.navigate("/plan"), "/plan page");
  assert.equal(await worker.navigate("/tasks"), "/tasks page");
  assert.equal(await worker.navigate("/"), "/ page");
});

test("an error page is never kept as the offline copy", async () => {
  const worker = loadWorker({ "/": 200, "/broken": 500 });
  await worker.fire("install");
  await worker.fire("activate");

  await worker.navigate("/");
  await worker.navigate("/broken");
  worker.network.online = false;

  assert.equal(await worker.navigate("/"), "/ page", "a 500 page replaced the shell");
  assert.equal(await worker.navigate("/broken"), "/ page");
});

test("a route never visited falls back to the home page offline", async () => {
  const worker = loadWorker({ "/": 200 });
  await worker.fire("install");
  await worker.fire("activate");
  worker.network.online = false;

  assert.equal(await worker.navigate("/insights"), "/ page");
});

test("activating replaces app cache versions and preserves unrelated caches", async () => {
  const worker = loadWorker({ "/": 200 });
  worker.store.set("huskypilot-v1", new Map([["/", "/plan page"]]));
  worker.store.set("huskypilot-v2", new Map([["/", "/ page"]]));
  worker.store.set("another-app", new Map([["/plan", "another app's response"]]));

  await worker.fire("install");
  await worker.fire("activate");

  assert.deepEqual([...worker.store.keys()], ["another-app", "huskypilot-v3"]);
  worker.network.online = false;
  assert.equal(await worker.navigate("/plan"), "/ page");
});

test("a temporary server failure serves the latest cached copy of the same route", async () => {
  const pages = { "/": 200, "/courses": 200, "/plan": 503 };
  const worker = loadWorker(pages);
  await worker.fire("install");
  await worker.navigate("/courses");
  pages["/courses"] = 503;
  assert.equal((await worker.page("/courses")).status, 200);
  assert.equal((await worker.page("/plan")).status, 503);
});

test("no-store pages are served online without replacing the offline cache", async () => {
  const worker = loadWorker({ "/": 200, "/courses": 200 }, { headers: { "cache-control": "private, no-store" } });
  await worker.fire("install");
  assert.equal(await worker.navigate("/courses"), "/courses page");
  worker.network.online = false;
  assert.equal(await worker.navigate("/courses"), "/ page");
});

test("cache writes complete with the fetch event and hashed assets can be read offline", async () => {
  const path = "/_next/static/chunks/courses.js";
  const worker = loadWorker({ [path]: 200 });
  const request = { method: "GET", mode: "cors", url: ORIGIN + path };
  const live = (await worker.fire("fetch", { request })) as Response;
  assert.equal(await live.text(), `${path} page`);
  assert.ok(worker.store.get("huskypilot-v3")?.has(path));
  worker.network.online = false;
  const cached = (await worker.fire("fetch", { request })) as Response;
  assert.equal(await cached.text(), `${path} page`);
});

test("optional cache writes and a cold offline start return usable responses", async () => {
  const worker = loadWorker({ "/courses": 200 }, { failWrites: true });
  assert.equal((await worker.page("/courses")).status, 200);
  worker.network.online = false;
  assert.equal((await worker.page("/courses")).status, 503);
});

test("API calls, cross-origin requests and writes are left to the browser", async () => {
  const worker = loadWorker({ "/api/calendar/import": 200, "/courses": 200 });
  for (const request of [
    { method: "GET", url: ORIGIN + "/api/calendar/import" },
    { method: "GET", url: "https://example.edu/courses" },
    { method: "POST", url: ORIGIN + "/courses" },
  ]) {
    assert.equal(await worker.fire("fetch", { request: { ...request, mode: "navigate" } }), undefined);
  }
  assert.equal(worker.store.size, 0);
});
