import assert from "node:assert/strict";
import { test } from "node:test";

import { openMaterialsStore } from "../src/lib/materials-store.ts";

async function fakeStore() {
  const touched: string[] = [];
  const transactions: Array<{
    names: string[];
    oncomplete?: () => void;
    onabort?: () => void;
    error: Error | null;
  }> = [];
  let closed = false;
  const database = {
    close: () => { closed = true; },
    transaction(names: string | string[]) {
      const transaction = {
        names: Array.isArray(names) ? names : [names],
        error: null,
        objectStore(name: string) {
          return { put: () => { touched.push(`put ${name}`); }, clear: () => { touched.push(`clear ${name}`); } };
        },
      };
      transactions.push(transaction);
      return transaction;
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: {
    open() {
      const request: { result: typeof database; onsuccess?: () => void } = { result: database };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  } });
  try {
    return { store: await openMaterialsStore(), touched, transactions, closed: () => closed };
  } finally {
    if (previous) Object.defineProperty(globalThis, "indexedDB", previous);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  }
}

const file = {
  key: "folder:Material.pdf", name: "Material.pdf", size: 4, type: "application/pdf", blob: new Blob(["%PDF"]),
  savedAt: "2026-09-21T15:00:00.000Z",
};

test("a material write resolves when the transaction commits", async () => {
  const { store, touched, transactions, closed } = await fakeStore();
  let finished = false;
  const write = store.putFile(file).then(() => { finished = true; });
  await Promise.resolve();
  assert.equal(finished, false);
  assert.deepEqual(touched, ["put files"]);
  transactions[0].oncomplete?.();
  await write;
  assert.equal(finished, true);
  store.close?.();
  assert.equal(closed(), true);
});

test("an aborted material write rejects even after the request was queued", async () => {
  const { store, transactions } = await fakeStore();
  const write = store.putFile(file);
  transactions[0].error = new Error("Storage quota");
  const rejected = assert.rejects(write, /Storage quota/);
  transactions[0].onabort?.();
  await rejected;
});

test("clearing files and index uses one transaction", async () => {
  const { store, touched, transactions } = await fakeStore();
  const clear = store.clear();
  assert.equal(transactions.length, 1);
  assert.deepEqual(transactions[0].names, ["files", "meta"]);
  assert.deepEqual(touched, ["clear files", "clear meta"]);
  transactions[0].oncomplete?.();
  await clear;
});
