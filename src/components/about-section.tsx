"use client";

import { Info } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { useCalendar } from "@/components/calendar-provider";
import { t } from "@/lib/i18n";

const GITHUB = "https://github.com/NoGod3524/betterhuskyct";

/** What the project promises and what it does not, in the open, with where to check and whom to reach. */
export function AboutSection() {
  const { locale } = useCalendar();
  const promises = ["about.free", "about.open", "about.yours", "about.notracking"] as const;
  const nots = ["about.not1", "about.not2", "about.not3", "about.not4"] as const;
  const link = "font-medium text-[var(--blue)] underline-offset-2 hover:underline";

  return (
    <section className="bh-page bh-reader" aria-labelledby="about-heading">
      <PageHeader
        icon={Info}
        id="about-heading"
        title={t(locale, "about.title")}
        description={t(locale, "about.intro")}
      />

      <div className="bh-panel bh-article">
        <section>
          <h2>{t(locale, "about.promiseTitle")}</h2>
          <ul className="mt-2 grid gap-2">
            {promises.map((key) => (
              <li key={key}>
                {t(locale, key)}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t(locale, "about.notTitle")}</h2>
          <ul className="mt-2 grid gap-2">
            {nots.map((key) => (
              <li key={key}>
                {t(locale, key)}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t(locale, "about.costTitle")}</h2>
          <p className="mt-2">{t(locale, "about.costBody")}</p>
        </section>
        <section>
          <h2>{t(locale, "about.verifyTitle")}</h2>
          <p className="mt-2">
            {t(locale, "about.verifyBody")}{" "}
            <a href={`${GITHUB}/blob/main/tools/extension/VERIFY.md`} target="_blank" rel="noopener noreferrer" className={link}>
              {t(locale, "about.verifyLink")}
            </a>
          </p>
        </section>
        <section>
          <h2>{t(locale, "about.whoTitle")}</h2>
          <p className="mt-2">{t(locale, "about.whoBody")}</p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a href={GITHUB} target="_blank" rel="noopener noreferrer" className={link}>
              {t(locale, "about.sourceLink")}
            </a>
            <a href={`${GITHUB}/issues`} target="_blank" rel="noopener noreferrer" className={link}>
              {t(locale, "about.issuesLink")}
            </a>
            <a href={`${GITHUB}/security/advisories/new`} target="_blank" rel="noopener noreferrer" className={link}>
              {t(locale, "about.securityLink")}
            </a>
            <Link href="/privacy" className={link}>
              {t(locale, "about.privacyLink")}
            </Link>
          </p>
        </section>
      </div>
    </section>
  );
}
