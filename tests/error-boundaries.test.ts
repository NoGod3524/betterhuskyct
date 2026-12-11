import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PageError from "../src/app/error.tsx";
import GlobalError from "../src/app/global-error.tsx";
import { installDom } from "./support/dom.ts";

test("the global fallback supplies its own document, languages and home link", () => {
  const html = renderToStaticMarkup(createElement(GlobalError, { reset() {} }));
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<body><main>/);
  assert.match(html, /lang="zh-CN"/);
  assert.match(html, /请重试/);
  assert.match(html, /href="\/"/);
});

test("the route fallback retries without needing a calendar or locale provider", async () => {
  const dom = installDom();
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.body);
  let retries = 0;
  try {
    await act(() => root.render(createElement(PageError, { reset: () => { retries++; } })));
    const button = document.querySelector("button")!;
    assert.match(button.textContent, /Try again.*重试/);
    await act(() => button.click());
    assert.equal(retries, 1);
    let refreshes = 0;
    await act(() => root.render(createElement(PageError, { retry: () => { refreshes++; }, reset: () => { retries++; } })));
    await act(() => document.querySelector("button")!.click());
    assert.equal(refreshes, 1);
    assert.equal(retries, 1);
  } finally {
    await act(() => root.unmount());
    await dom.uninstall();
  }
});
