"use client";

import PageError from "./error";

export default function GlobalError(props: Parameters<typeof PageError>[0]) {
  return (
    <html lang="en">
      <head>
        <title>BetterHuskyCT</title>
        {/* The root layout and its style sheets may be unavailable here. */}
        <style>{`
          :root { color-scheme: light dark; }
          .bh-error { max-width: 38rem; margin: 2rem auto; font: 0.875rem/1.5 system-ui, sans-serif; }
          .bh-error > div { padding: 1rem; }
          .bh-error h1 { margin: 0; padding: 1rem; border-radius: 12px; background: color-mix(in srgb, LinkText 8%, Canvas); }
          .bh-actions { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
          .bh-actions :is(a, button) { display: inline-flex; align-items: center; min-height: 44px; }
        `}</style>
      </head>
      <body><main><PageError {...props} /></main></body>
    </html>
  );
}
