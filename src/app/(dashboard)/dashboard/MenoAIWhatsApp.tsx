"use client";
import { useTranslation } from "@/lib/i18n";
import { MessageCircle } from "lucide-react";

export default function MenoAIWhatsApp() {
  const { t } = useTranslation();

  return (
    <div
      className="animate-fade-slide-up opacity-0 backdrop-blur-md bg-emerald-500/10 dark:bg-emerald-900/20 border border-emerald-400/30 rounded-2xl p-6"
      style={{ animationDelay: "300ms" }}
    >
      <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
        <div className="flex-shrink-0 w-12 h-12 rounded-2xl bg-emerald-500/20 flex items-center justify-center">
          <MessageCircle className="w-6 h-6 text-emerald-400" />
        </div>
        <div className="flex-1">
          <h3 className="text-gray-900 dark:text-white font-semibold text-lg">
            {t("subscription.menoai.title")}
          </h3>
          <p className="text-gray-700 dark:text-gray-300 text-sm mt-1">
            {t("whatsappBeta.description")}
          </p>
        </div>
        <a
          href="https://wa.me/254765440035"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600"
        >
          {t("whatsappBeta.cta")}
        </a>
      </div>
    </div>
  );
}
