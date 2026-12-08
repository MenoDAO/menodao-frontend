"use client";

import { useTranslation } from "@/lib/i18n";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { useId } from "react";

const capabilities = [
  "whatsappBeta.dentalQuestions",
  "whatsappBeta.bookVisit",
  "whatsappBeta.membershipHelp",
] as const;

export default function MenoAIWhatsApp() {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-x-6 gap-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900 sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <MessageCircle aria-hidden="true" className="size-[18px]" />
        </span>
        <div>
          <h2 id={titleId} className="text-base font-semibold text-gray-950 dark:text-white">
            MenoAI
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-gray-600 dark:text-gray-300">
            {t("whatsappBeta.widgetDescription")}
          </p>
        </div>
      </div>

      <ul
        role="list"
        className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-100 pt-3 text-sm font-medium text-gray-700 dark:border-gray-800 dark:text-gray-300 sm:col-span-2 sm:row-start-2"
      >
        {capabilities.map((capability) => (
          <li
            key={capability}
            className="rounded-md bg-gray-100 px-2.5 py-1 dark:bg-gray-800"
          >
            {t(capability)}
          </li>
        ))}
      </ul>

      <a
        href="https://wa.me/254765440035"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 sm:col-start-2 sm:row-start-1 sm:self-center"
      >
        {t("whatsappBeta.cta")}
        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
      </a>
    </section>
  );
}
