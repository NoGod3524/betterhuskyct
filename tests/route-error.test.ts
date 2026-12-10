import assert from "node:assert/strict";
import { after, test } from "node:test";
import { LOCALE_STORAGE_KEY, t } from "../src/lib/i18n.ts";
import { installDom } from "./support/dom.ts";

const dom = installDom();
const { window } = dom;
const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { renderToStaticMarkup } = await import("react-dom/server");
const { CalendarProvider } = await import("../src/components/calendar-provider.tsx");
const { default: RouteError } = await import("../src/app/error.tsx");
const { default: GlobalError } = await import("../src/app/global-error.tsx");
after(() => dom.uninstall());

test("a failed route offers a localized retry and recovery link", async () => {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN");
  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  let retries = 0;
  await act(async () => root.render(createElement(CalendarProvider, {
    initialNow: new Date().toISOString(), children: createElement(RouteError, { reset: () => { retries++; } }),
  })));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 25)); });
  const alert = container.querySelector('[role="alert"]');
  assert.ok(alert?.textContent?.includes(t("zh-CN", "errors.pageTitle")));
  const button = alert?.querySelector("button");
  assert.equal(button?.textContent, t("zh-CN", "errors.tryAgain"));
  assert.equal(alert?.querySelector("a")?.getAttribute("href"), "/");
  assert.ok(button);
  await act(async () => button.click());
  assert.equal(retries, 1);
  await act(async () => root.unmount());
});

test("layout failure can render a standalone recovery document", () => {
  const html = renderToStaticMarkup(createElement(GlobalError, { reset() {} }));
  assert.match(html, /<html lang="en">/);
  assert.ok(html.includes(t("en", "errors.appTitle")));
  assert.ok(html.includes(t("en", "errors.tryAgain")));
});
