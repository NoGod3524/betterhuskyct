import { BACKGROUND_PROTOCOL, createBackgroundSync } from "./background-sync.js";

const PREFIX = "gm:";
const HUSKYCT = "https://lms.uconn.edu/";
const backgroundSync = createBackgroundSync(chrome);
backgroundSync.install();

/** The helper's storage as it is now, without the prefix, for the page to start from. */
async function snapshot() {
  const all = await chrome.storage.local.get(null);
  const boot = {};
  for (const name of Object.keys(all)) if (name.startsWith(PREFIX)) boot[name.slice(PREFIX.length)] = all[name];
  return boot;
}

async function inject(tabId, documentId) {
  // The tab may navigate while its storage snapshot is being read.
  const target = { tabId, documentIds: [documentId] };
  const boot = await backgroundSync.enqueue(snapshot);
  await chrome.scripting.executeScript({
    target,
    world: "MAIN",
    func: (value) => {
      globalThis.__bhcExtBoot = value;
    },
    args: [boot],
  });
  await chrome.scripting.executeScript({ target, world: "MAIN", files: ["shim.js", "huskyct-helper.js"] });
}

// Tabs this extension opened for a sync, which are the only ones it will close again.
async function opened() {
  return (await chrome.storage.session.get("opened")).opened || {};
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.protocol === BACKGROUND_PROTOCOL && ["worker", "background"].includes(message.target)) {
    backgroundSync.handle(message, sender).then(reply).catch(() => reply({ ok: false, reason: "failed" }));
    return true;
  }
  const tabId = sender.tab && sender.tab.id;
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || typeof sender.documentId !== "string" ||
      typeof tabId !== "number" || !message ||
      !/^https:\/\/(?:lms\.uconn\.edu|huskyct\.uconn\.edu|betterhuskyct\.vercel\.app)\//.test(sender.url || "")) return;
  let work;
  if (message.kind === "ready") {
    work = inject(tabId, sender.documentId);
  } else {
    if (typeof message.id !== "string" || !message.id.length || message.id.length > 200) return;
    const key = sender.documentId + ":" + message.id;
    if (message.kind === "open" && typeof message.url === "string" && message.url.startsWith(HUSKYCT)) {
      work = backgroundSync.enqueue(async () => {
        const map = await opened();
        if (typeof map[key] === "number") return;
        const tab = await chrome.tabs.create({ url: message.url, active: message.options?.active !== false, openerTabId: tabId });
        map[key] = tab.id;
        await chrome.storage.session.set({ opened: map });
      });
    } else if (message.kind === "close") {
      work = backgroundSync.enqueue(async () => {
        const map = await opened();
        const id = map[key];
        if (typeof id !== "number") return;
        delete map[key];
        await chrome.storage.session.set({ opened: map });
        await chrome.tabs.remove(id);
      });
    }
  }
  if (work) {
    work.then(() => reply({ ok: true }), () => reply({ ok: false }));
    return true;
  }
});
