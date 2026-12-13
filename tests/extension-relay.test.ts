import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../tools/extension/relay.js", import.meta.url), "utf8");
const PROTOCOL = "betterhuskyct/background@1";
const settle = () => new Promise(resolve => setImmediate(resolve));
function load(origin = "https://betterhuskyct.vercel.app") {
  const handlers = new Map<string, Array<(event: Record<string, unknown>) => void>>();
  const runtimeListeners: Array<(value: unknown) => void> = [];
  const sent: Array<Record<string, unknown>> = [], posted: Array<Record<string, unknown>> = [];
  const responses = new Map<string, unknown>();
  const window = {
    location: { origin },
    addEventListener: (kind: string, handler: (event: Record<string, unknown>) => void) => { handlers.set(kind, [...handlers.get(kind) ?? [], handler]); },
    postMessage: (message: Record<string, unknown>, target: string) => { assert.equal(target, origin); posted.push(message); },
  };
  const chrome = { runtime: { id: "test-extension",
    sendMessage: async (message: Record<string, unknown>) => { sent.push(message); return responses.get(String(message.kind)) ?? { ok: true, snapshot: null }; },
    onMessage: { addListener: (handler: (value: unknown) => void) => runtimeListeners.push(handler) },
  } };
  vm.runInNewContext(source, { window, chrome, Blob, atob, document: { visibilityState: "visible", addEventListener() {} } });
  return { sent, posted, responses,
    chunk: (data: string) => {
      let accepted = false;
      for (const handler of runtimeListeners) Reflect.apply(handler, null, [
        { protocol: PROTOCOL, target: "relay", kind: "material-chunk", requestId: "r", data },
        { id: "test-extension" }, () => { accepted = true; },
      ]);
      return accepted;
    },
    page: (data: unknown, from = origin, currentWindow = true) => handlers.get("message")?.forEach(handler => handler({ source: currentWindow ? window : {}, origin: from, data })),
    broadcast: (message: unknown) => runtimeListeners.forEach(handler => handler(message)),
  };
}

test("legacy GM writes use the trusted worker and broadcasts preserve the existing page protocol", async () => {
  const relay = load("https://lms.uconn.edu");
  relay.page({ protocol: "betterhuskyct/ext@1", from: "page", kind: "set", key: "basket", value: { count: 1 } });
  await settle();
  const write = relay.sent.find(message => message.kind === "gm-write")!;
  assert.equal(write.key, "gm:basket");
  assert.equal(write.target, "worker");
  assert.equal(relay.sent.some(message => message.kind === "claim"), false);
  relay.broadcast({ protocol: PROTOCOL, target: "relay", kind: "gm-changed", key: "basket", value: 2 });
  assert.equal(relay.posted[0].protocol, "betterhuskyct/ext@1");
  assert.equal(relay.posted[0].key, "basket");
  assert.equal(relay.posted[0].value, 2);
});

test("messages from another origin or frame do not reach GM storage or background controls", async () => {
  const relay = load();
  await settle();
  const count = relay.sent.length;
  const write = { protocol: "betterhuskyct/ext@1", from: "page", kind: "set", key: "basket", value: 1 };
  relay.page(write, "https://attacker.example");
  relay.page(write, "https://betterhuskyct.vercel.app", false);
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "run-now", requestId: "one" }, "https://attacker.example");
  await settle();
  assert.equal(relay.sent.length, count);
});

test("only the BetterHuskyCT app can send its deadline decisions to the worker", async () => {
  const view = { rows: [{ uid: "lab", due: 100, blocked: true }], archived: [] };
  const data = { protocol: PROTOCOL, target: "relay", kind: "reminder-state", view };
  const relay = load();
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ready" });
  assert.ok(relay.posted.some((item) => item.kind === "request-reminders" && item.target === "app"));
  relay.page(data, "https://lms.uconn.edu");
  relay.page(data, undefined, false);
  relay.page(data);
  const other = load("https://lms.uconn.edu");
  other.page(data);
  await settle();
  const received = relay.sent.filter((msg) => msg.kind === "reminder-state");
  assert.equal(received.length, 1);
  assert.equal(received[0].target, "worker");
  assert.deepEqual(received[0].view, view);
  assert.equal(other.sent.some((msg) => msg.kind === "reminder-state"), false);
});

test("only the exact offered lease and revision can be acknowledged", async () => {
  const relay = load();
  await settle();
  relay.responses.set("claim", { ok: true, leaseId: "lease-one", snapshot: { revision: "revision-one" }, changes: { version: 1, entries: [], baselines: [] } });
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ready" });
  await settle();
  assert.equal(relay.posted.find(message => message.kind === "offer")?.leaseId, "lease-one");
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ack", leaseId: "old-lease", revision: "revision-one" });
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ack", leaseId: "lease-one", revision: "old-revision" });
  assert.equal(relay.sent.filter(message => message.kind === "ack").length, 0);
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ack", leaseId: "lease-one", revision: "revision-one" });
  await settle();
  assert.equal(relay.sent.filter(message => message.kind === "ack").length, 1);
});

test("only the official app origin gets cached offers or forwards settings", async () => {
  const relay = load("https://lms.uconn.edu");
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ready" });
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "settings", requestId: "one", settings: { enabled: true } });
  await settle();
  assert.equal(relay.sent.some(message => ["claim", "settings"].includes(String(message.kind))), false);
  assert.deepEqual(relay.posted, []);
});

test("completion availability is retried when it arrives during an older in-flight claim", async () => {
  const relay = load();
  await settle();
  let release!: (value: unknown) => void;
  relay.responses.set("claim", new Promise(resolve => { release = resolve; }));
  relay.page({ protocol: PROTOCOL, target: "relay", kind: "ready" });
  relay.broadcast({ protocol: PROTOCOL, target: "relay", kind: "available" });
  relay.responses.set("claim", { ok: true, leaseId: "new-lease", snapshot: { revision: "new-revision" }, changes: { version: 1, entries: [], baselines: [] } });
  release({ ok: true, snapshot: null });
  await settle();
  assert.equal(relay.posted.find(message => message.kind === "offer")?.leaseId, "new-lease");
});

test("the app relay forwards one material key and preserves the request id", async () => {
  const relay = load();
  const key = "https://lms.uconn.edu/bbcswebdav/file";
  const request = { protocol: PROTOCOL, target: "relay", kind: "material", requestId: "r", key };
  relay.page(request, undefined, false);
  relay.page(request);
  await settle();
  assert.equal(relay.sent.filter((item) => item.kind === "material" && item.key === key).length, 1);
  assert.ok(relay.posted.some((item) => item.kind === "response" && item.requestId === "r"));
});

test("the relay joins only an active download and discards incomplete data", async () => {
  const relay = load();
  const key = "https://lms.uconn.edu/bbcswebdav/chunked";
  const request = { protocol: PROTOCOL, target: "relay", kind: "material", requestId: "r", key };
  assert.equal(relay.chunk(btoa("first")), false);
  relay.responses.set("material", { ok: true, file: { key, data: btoa("last"), type: "application/pdf", size: 9 } });
  relay.page(request);
  assert.ok(relay.chunk(btoa("first")));
  await settle();
  const reply = relay.posted.at(-1)!.response as { file: { blob: Blob } };
  assert.equal(await reply.file.blob.text(), "firstlast");
  assert.equal(relay.chunk(btoa("late")), false);
  relay.responses.set("material", { ok: true, file: { key, data: btoa("last"), type: "application/pdf", size: 12 } });
  relay.page(request);
  assert.ok(relay.chunk(btoa("first")));
  await settle();
  assert.equal((relay.posted.at(-1)!.response as { ok: boolean }).ok, false);
});
