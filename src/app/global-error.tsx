"use client";

import PageError from "./error";

export default function GlobalError(props: Parameters<typeof PageError>[0]) {
  return (
    <html lang="en">
      <head><title>BetterHuskyCT</title></head>
      <body><main><PageError {...props} /></main></body>
    </html>
  );
}
