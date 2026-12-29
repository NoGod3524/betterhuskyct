// Run from the repository root with Node 24, after npm run build.
// Use a new browser context per viewport. Only this script's fictional records are seeded.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, access } from "node:fs/promises";
import { createServer } from "node:net";
import { resolve, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromium, devices } from "playwright";

const { values: options } = parseArgs({ options: {
  out: { type: "string" }, route: { type: "string", default: "/" },
  state: { type: "string", default: "inbox" }, lang: { type: "string", default: "zh-CN" },
  theme: { type: "string", default: "light" }, browser: { type: "string" },
  widths: { type: "string", default: "390,820,1440" }, port: { type: "string" },
  exercise: { type: "boolean" },
} });
const { state, lang, theme, route } = options;
if (!options.out || !["inbox", "demo", "empty", "long"].includes(state) ||
    !["en", "zh-CN"].includes(lang) || !["light", "dark"].includes(theme) ||
    !/^\/(?!\/)[^\\]*$/.test(route)) throw new Error("Check --out, --state, --lang, --theme and --route in SKILL.md");
const widths = options.widths.split(",").map(Number);
if (!widths.every(w => Number.isInteger(w) && w >= 320 && w <= 3840)) throw new Error("Invalid --widths");
const output = resolve(options.out);
const now = "2026-10-14T14:00:00Z";
const local = (day, time) => new Date("2026-10-" + day + "T" + time + ":00-04:00").toISOString();
const rows = [
  ["ENGL 1007", "Reading response · The urban landscape", 13, "23:59"],
  ["CSE 2050", "Lab 06 · Binary search trees", 14, "14:30"],
  ["MATH 2110Q", "Problem set 5 · Partial derivatives", 14, "23:59"],
  ["PSYC 1100", "Quiz 4 · Learning and memory", 15, "17:00"],
  ["ENGL 1007", "Research proposal", 16, "12:00"],
  ["CSE 2050", "Project milestone 2", 18, "23:59"],
];
const events = rows.map(([course, title, day, time], i) => ({
  id: "sample-" + i, course, title, kind: "assignment", start: local(day, time),
  end: null, allDay: false, dateKey: null, location: null,
}));
const entries = [
  ["announcement-new", "CSE 2050", "Office hours moved to Thursday", "09:42", "/announcements"],
  ["deadline-moved", "ENGL 1007", "Research proposal", "08:30", "/tasks", { from: "2026-10-15", to: "2026-10-16" }],
  ["file-new", "MATH 2110Q", "Week 7 · Lecture notes.pdf", "08:12", "/materials"],
].map(([kind, courseCode, title, time, page, detail], i) => ({
  id: "change-" + i, kind, courseCode, title, at: local(14, time), ref: { page }, detail, read: false,
}));
if (state === "long") {
  events[0].title = "Final research portfolio " + "SampleCourseProject".repeat(6);
  entries[0].title = "课程安排与课堂讨论分组调整 · " + "CourseAnnouncement".repeat(6);
}
const seed = { "huskypilot.locale.v1": lang, "huskypilot.theme.v1": theme };
if (state !== "demo") {
  seed["huskypilot.subscriptions.v1"] = JSON.stringify({ version: 1, subscriptions: [{
    id: "example", name: null, courseId: null, importedAt: now, events: state === "empty" ? [] : events,
  }] });
  seed["huskypilot.changes.v1"] = JSON.stringify({ version: 1, baselines: [], entries: state === "empty" ? [] : entries });
  seed["huskypilot.courseColors.v1"] = JSON.stringify({ ENGL1007: "#9355bf", CSE2050: "#1765c0", MATH2110Q: "#008264", PSYC1100: "#b56719" });
}

const host = "127.0.0.1";
let server;
async function origin() {
  if (options.port) {
    if (!/^\d{1,5}$/.test(options.port)) throw new Error("Expected a local port");
    return "http://" + host + ":" + options.port;
  }
  await access(".next/BUILD_ID");
  const probe = createServer().listen(0, host);
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(done => probe.close(done));
  const address = "http://" + host + ":" + port;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", host, "-p", String(port)],
    { windowsHide: true, stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
  for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt++) {
    try {
      const response = await fetch(address, {signal: AbortSignal.timeout(3000)});
      await response.body?.cancel();
      if (response.ok) return address;
    } catch { /* server starting */ }
    await delay(200);
  }
  throw new Error("Production server did not start");
}

async function launch() {
  if (options.browser) return chromium.launch({ channel: options.browser });
  for (const channel of ["chrome", "msedge"]) {
    try { return await chromium.launch({ channel }); } catch { /* try the next installed browser */ }
  }
  return chromium.launch();
}

async function capture(browser, address, width) {
  const height = width <= 360 ? 720 : width < 640 ? 844 : width < 1024 ? 1080 : 960;
  const device = width < 640 ? devices["iPhone 13"] : width < 1024 ? devices["iPad Pro 11"] : {};
  const context = await browser.newContext({
    ...device, viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 1,
    locale: lang === "en" ? "en-US" : lang, timezoneId: "America/New_York",
    colorScheme: theme, reducedMotion: "reduce", serviceWorkers: "block",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(data => {
    if (!sessionStorage.getItem("sample-ready")) {
      for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
      sessionStorage.setItem("sample-ready", "1");
    }
  }, seed);
  const response = await page.goto(address + route, { waitUntil: "networkidle" });
  if (!response.ok()) throw new Error("HTTP " + response.status());
  await page.locator("main").waitFor();
  await page.waitForFunction(locale => document.documentElement.lang === locale, lang);
  const populated = route === "/" && (state === "inbox" || state === "long");
  const due = page.locator('section[aria-labelledby="due-heading"]');
  const unread = page.locator('section[aria-labelledby="changes-heading"] li');
  if (populated) {
    await due.getByRole("checkbox").nth(events.length - 1).waitFor();
    await unread.nth(entries.length - 1).waitFor();
  }
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    firstTask: document.querySelector("#due-heading")?.closest("section")?.querySelector("article")?.getBoundingClientRect().top,
    firstChange: document.querySelector("#changes-heading")?.closest("section")?.querySelector("li")?.getBoundingClientRect().top,
  }));
  const file = join(output, [state, lang, theme, width].join("-") + ".png");
  await page.screenshot({ path: file, animations: "disabled" });
  process.stdout.write(JSON.stringify({ width, height, ...metrics }) + "\n");
  if (options.exercise && populated) {
    // Checking removes the row immediately. A checked-state assertion would target the next task.
    await due.getByRole("checkbox").first().click();
    await due.getByRole("checkbox").nth(events.length - 1).waitFor({ state: "detached" });
    await unread.first().getByRole("button").click();
    await unread.nth(entries.length - 1).waitFor({ state: "detached" });
    await page.reload({ waitUntil: "networkidle" });
    if (await due.getByRole("checkbox").count() !== events.length - 1 || await unread.count() !== entries.length - 1)
      errors.push("Completion or read state did not persist");
  }
  await context.close();
  if (metrics.overflow > 0) errors.push("Horizontal overflow: " + metrics.overflow);
  if (errors.length) throw new Error(errors.join("\n"));
}
let browser;
try {
  await mkdir(output, { recursive: true });
  const address = await origin();
  browser = await launch();
  for (const width of widths) await capture(browser, address, width);
} finally {
  await browser?.close();
  if (server?.exitCode === null) server.kill();
}
