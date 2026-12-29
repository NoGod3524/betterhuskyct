"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { useCalendar } from "@/components/calendar-provider";
import { t } from "@/lib/i18n";

const GITHUB = "https://github.com/NoGod3524/betterhuskyct";

/** The privacy policy of the helper, in the open, for the stores' listings to point at. */
export function PrivacySection() {
  const { locale } = useCalendar();
  const never = ["privacy.never1", "privacy.never2", "privacy.never3"] as const;
  const perms = ["privacy.perm1", "privacy.perm2", "privacy.perm3", "privacy.perm4", "privacy.perm5"] as const;

  return (
    <section className="bh-page bh-reader" aria-labelledby="privacy-heading">
      <PageHeader
        icon={ShieldCheck}
        id="privacy-heading"
        title={t(locale, "privacy.title")}
        description={t(locale, "privacy.updated")}
      />
      <p className="mt-4 text-sm leading-6">{t(locale, "privacy.intro")}</p>

      <div className="bh-panel bh-article">
        <section>
          <h2>{t(locale, "privacy.readsTitle")}</h2>
          <p className="mt-2">{t(locale, "privacy.readsBody")}</p>
        </section>
        <section>
          <h2>{t(locale, "privacy.neverTitle")}</h2>
          <ul className="mt-2 grid gap-2">
            {never.map((key) => (
              <li key={key}>
                {t(locale, key)}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t(locale, "privacy.goesTitle")}</h2>
          <p className="mt-2">{t(locale, "privacy.goesBody")}</p>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{t(locale, "privacy.siteBody")}</p>
        </section>
        <section>
          <h2>{t(locale, "privacy.permsTitle")}</h2>
          <ul className="mt-2 grid gap-2">
            {perms.map((key) => (
              <li key={key}>
                {t(locale, key)}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t(locale, "privacy.contactTitle")}</h2>
          <p className="mt-2">
            {t(locale, "privacy.contactBody")}{" "}
            <a href={GITHUB} className="font-semibold text-[var(--accent-ink)] underline underline-offset-2">
              {t(locale, "privacy.contactLink")}
            </a>
          </p>
          <p className="mt-6 text-xs">
            <Link href="/" className="tap-link font-semibold text-[var(--accent-ink)] underline underline-offset-2">
              {t(locale, "nav.today")}
            </Link>
          </p>
        </section>
      </div>
    </section>
  );
}
