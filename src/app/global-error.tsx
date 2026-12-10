"use client";

import { DEFAULT_LOCALE, t } from "@/lib/i18n";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang={DEFAULT_LOCALE}>
      <body>
        <main>
          <h1>{t(DEFAULT_LOCALE, "errors.appTitle")}</h1>
          <button type="button" onClick={reset}>{t(DEFAULT_LOCALE, "errors.tryAgain")}</button>
        </main>
      </body>
    </html>
  );
}
