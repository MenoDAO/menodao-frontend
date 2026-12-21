"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  MessageCircle,
  Instagram,
  Menu,
  MapPin,
  X,
  Heart,
  Banknote,
  CreditCard,
} from "lucide-react";
import "./community.css";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { I18nextProvider } from "react-i18next";
import { partnerClinics, testimonials, companyInfo } from "./content";
import i18n, { detectLocale, useTranslation } from "@/lib/i18n";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const marketingLinks = [
  { href: "#about", label: "nav.about" },
  { href: "#services", label: "nav.services" },
  { href: "/menoai", label: "nav.menoAI" },
  { href: "#how-it-works", label: "nav.howItWorks" },
  { href: "#gallery", label: "nav.gallery" },
  { href: "#contact", label: "nav.contact" },
];

export default function Home() {
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Suppress first paint until locale is confirmed — prevents English flash
  const [localeReady, setLocaleReady] = useState(false);

  useEffect(() => {
    // Match the original landing behaviour: stored preference, then browser language.
    void i18n.changeLanguage(detectLocale()).then(() => setLocaleReady(true));
  }, []);

  useEffect(() => {
    if (localeReady && window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [localeReady]);

  return (
    <I18nextProvider i18n={i18n}>
      {/* Hold render until locale is confirmed to prevent English flash */}
      {!localeReady ? null : (
        <div className="min-h-screen bg-white">
          <header
            className="meno-marketing-nav fixed inset-x-0 top-0 z-50 border-b border-emerald-950/20 bg-[#10372e] text-white"
            onKeyDown={(event) => {
              if (event.key === "Escape" && mobileMenuOpen) {
                setMobileMenuOpen(false);
                document.getElementById("marketing-menu-toggle")?.focus();
              }
            }}
          >
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8 lg:h-[76px]">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-100"
              >
                <span className="grid size-9 place-items-center rounded-lg bg-[#edf4ee] lg:size-10">
                  <Image
                    width={48}
                    height={48}
                    unoptimized
                    src="/logo.png"
                    alt=""
                    className="size-8"
                    onError={(event) => {
                      if (!event.currentTarget.src.endsWith("/logo.svg"))
                        event.currentTarget.src = "/logo.svg";
                    }}
                  />
                </span>
                <span className="text-[1.35rem] font-semibold leading-none tracking-[-0.025em]">
                  MenoDAO
                </span>
              </a>

              <nav
                aria-label={t("nav.menu")}
                className="hidden items-center gap-1 lg:flex xl:gap-3"
              >
                {marketingLinks.map(({ href, label }) => (
                  <a
                    key={href}
                    href={href}
                    className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-2.5 text-[15px] font-medium text-emerald-50/90 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-100"
                  >
                    {t(label)}
                  </a>
                ))}
              </nav>

              <a
                href="https://app.menodao.org"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden min-h-11 shrink-0 items-center gap-2 rounded-lg bg-[#edf4ee] px-4 text-[15px] font-semibold text-[#10372e] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-100 lg:inline-flex"
              >
                {t("nav.getStarted")}
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>

              <button
                id="marketing-menu-toggle"
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={t(mobileMenuOpen ? "nav.closeMenu" : "nav.menu")}
                aria-expanded={mobileMenuOpen}
                aria-controls="marketing-mobile-nav"
                className="grid size-11 shrink-0 place-items-center rounded-lg border border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-100 lg:hidden"
              >
                {mobileMenuOpen ? (
                  <X aria-hidden="true" className="size-5" />
                ) : (
                  <Menu aria-hidden="true" className="size-5" />
                )}
              </button>
            </div>

            <nav
              id="marketing-mobile-nav"
              aria-label={t("nav.menu")}
              className={`${mobileMenuOpen ? "block" : "hidden"} max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/20 px-5 pb-5 pt-2 sm:px-8 lg:hidden`}
            >
              {marketingLinks.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11 items-center border-b border-white/15 px-1 py-2 text-base font-medium text-emerald-50 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-100"
                >
                  {t(label)}
                </a>
              ))}
              <a
                href="https://app.menodao.org"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#edf4ee] px-4 text-base font-semibold text-[#10372e] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-100"
              >
                {t("nav.getStarted")}
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>
            </nav>
          </header>

          <section id="home" className="bg-[#edf4ee] text-slate-950">
            <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-8 pt-24 sm:px-8 sm:pt-28 lg:grid-cols-[1fr_1fr] lg:gap-14 lg:pb-14 lg:pt-36">
              <div>
                <h1 className="max-w-xl text-balance font-outfit text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-5xl lg:text-[3.75rem]">
                  {t("hero.headline")}
                </h1>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-700 sm:text-lg">
                  {t("hero.subheadline")}
                </p>
                <div className="mt-7 grid gap-2.5 min-[430px]:flex min-[430px]:flex-wrap min-[430px]:items-center min-[430px]:gap-3">
                  <a
                    href="https://app.menodao.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
                  >
                    {t("hero.ctaText")}
                  </a>
                  <a
                    href="https://wa.me/254743178950?text=Hi%20MenoDAO%2C%20I%20need%20treatment%20support"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center justify-center rounded-lg border border-emerald-900/30 px-5 font-semibold text-emerald-950 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
                  >
                    {t("hero.ctaSecondary")}
                  </a>
                </div>
                <div className="mt-6 border-t border-emerald-950/15 pt-4">
                  <a
                    href="https://wa.me/254765440035"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-2 font-semibold text-emerald-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
                  >
                    <MessageCircle aria-hidden="true" className="h-5 w-5" />
                    {t("whatsappBeta.cta")}
                  </a>
                  <p className="text-sm text-slate-700">
                    {t("whatsappBeta.description")}
                  </p>
                </div>
              </div>
              <figure className="min-w-0">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-emerald-100 lg:aspect-[5/4]">
                  <Image
                    src="/clinic-hero.webp"
                    alt=""
                    fill
                    priority
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-slate-700">
                  <span>{t("hero.servingBadge")}</span>
                  <span>
                    {t("hero.partneredClinics", {
                      count: partnerClinics.length,
                    })}
                  </span>
                </figcaption>
              </figure>
            </div>
            <div className="border-t border-emerald-950/15">
              <div className="mx-auto flex max-w-7xl flex-wrap gap-x-8 gap-y-2 px-5 py-4 text-sm font-medium text-emerald-950 sm:px-8">
                <span>{t("hero.trustMembers")}</span>
                <span>{t("hero.trustTransparent")}</span>
                <span>{t("hero.trustOwned")}</span>
              </div>
            </div>
          </section>

          {/* M-Pesa Trust Badge Section */}
          <section className="border-b border-slate-200 bg-white py-6">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col md:flex-row items-center justify-center gap-3 md:gap-6 text-center md:text-left">
                <div className="flex items-center gap-3">
                  <div className="relative w-40 h-14">
                    <Image
                      src="/mpesa-logo.png"
                      alt="Lipa na M-PESA Logo"
                      fill
                      className="object-contain"
                      priority
                    />
                  </div>
                </div>
                <div className="hidden md:block w-px h-12 bg-green-300"></div>
                <div className="flex items-center gap-2 text-gray-700">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <span className="font-medium">
                    {t("mpesa.instantActivation")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <span className="font-medium">
                    {t("mpesa.cancelAnytime")}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <div className="community">
            <section id="how-it-works">
              <div>
                <h2>
                  {t("howItWorks.title")} {t("howItWorks.titleHighlight")}
                </h2>
                <p>{t("howItWorks.subtitle")}</p>
                <ol className="columns">
                  {[Banknote, Heart, CreditCard].map((Icon, i) => (
                    <li key={i}>
                      <Icon aria-hidden />
                      <h3>{t(`howItWorks.step${i + 1}Title`)}</h3>
                      <p>{t(`howItWorks.step${i + 1}Desc`)}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section className="mint">
              <div className="split">
                <div>
                  <h2>{t("partnerClinics.title")}</h2>
                  <p>{t("partnerClinics.subtitle")}</p>
                </div>
                <ul className="facilities">
                  {partnerClinics.map((clinic) => (
                    <li key={clinic.name}>
                      <MapPin aria-hidden />
                      <div>
                        <h3>{clinic.name}</h3>
                        <p>{clinic.location}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section id="services">
              <div>
                <h2>{t("plans.title")}</h2>
                <p>{t("plans.subtitle")}</p>
                <div className="columns plans">
                  {["bronze", "silver", "gold"].map((plan) => (
                    <article key={plan}>
                      <h3>{t(`plans.${plan}.name`)}</h3>
                      <p>{t(`plans.${plan}.bestFor`)}</p>
                      <div className="price">
                        KES <strong>{t(`plans.${plan}.price`)}</strong>
                        {t(`plans.${plan}.perMonth`)}
                      </div>
                      <ul>
                        {(plan === "bronze" ? [1, 2, 3] : [1, 2, 3, 4]).map(
                          (n) => (
                            <li key={n}>
                              <CheckCircle2 aria-hidden />
                              <div>
                                {t(`plans.${plan}.feature${n}Title`)}
                                <small>
                                  {t(`plans.${plan}.feature${n}Desc`)}
                                </small>
                              </div>
                            </li>
                          ),
                        )}
                      </ul>
                      <a className="action" href="https://app.menodao.org">
                        {t(`plans.${plan}.cta`)}
                      </a>
                    </article>
                  ))}
                </div>
                <details className="savings">
                  <summary>{t("plans.savings.title")}</summary>
                  <div className="pair">
                    {[false, true].map((included) => (
                      <div key={String(included)}>
                        <h3>
                          {t(
                            included
                              ? "plans.savings.withTitle"
                              : "plans.savings.withoutTitle",
                          )}
                        </h3>
                        {["toothache", "filling", "cleaning", "checkup"].map(
                          (item, i) => (
                            <p key={item}>
                              {t(`plans.savings.${item}`)}{" "}
                              {included
                                ? t(
                                    i === 3
                                      ? "plans.savings.unlimited"
                                      : "plans.savings.included",
                                  )
                                : [
                                    "KES 5,000",
                                    "KES 8,000",
                                    "KES 3,000",
                                    "KES 2,000",
                                  ][i]}
                            </p>
                          ),
                        )}
                        <strong>
                          {t(
                            included
                              ? "plans.savings.withYearly"
                              : "plans.savings.withoutTotal",
                          )}
                        </strong>
                      </div>
                    ))}
                  </div>
                </details>
                <p>
                  {t("plans.notSure")}{" "}
                  <a href="https://chat.whatsapp.com/ItBoBWNdvPG7LGt8Ieu13C?mode=wwt">
                    {t("plans.chatWhatsApp")}
                  </a>
                </p>
              </div>
            </section>

            <section className="forest">
              <div>
                <h2>{t("whyMenodao.title")}</h2>
                <p>{t("whyMenodao.subtitle")}</p>
                <div className="columns">
                  {[1, 2, 3].map((n) => (
                    <article key={n}>
                      <h3>{t(`whyMenodao.card${n}Title`)}</h3>
                      <p>{t(`whyMenodao.card${n}Desc`)}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section>
              <div className="split">
                <div>
                  <h2>{t("chamaRules.title")}</h2>
                  <p>{t("chamaRules.subtitle")}</p>
                </div>
                <div>
                  {[
                    ["coverage", "emergency", "major"],
                    ["instant", "upfront", "zeroWait"],
                    ["money", "treasury", "audited"],
                    ["memberOwned", "voice", "noFees"],
                  ].map(([group, ...items]) => (
                    <details key={group} open={group === "coverage"}>
                      <summary>{t(`chamaRules.${group}Title`)}</summary>
                      {items.map((item) => (
                        <div key={item}>
                          <strong>{t(`chamaRules.${item}Title`)}</strong>
                          <p>{t(`chamaRules.${item}Desc`)}</p>
                        </div>
                      ))}
                    </details>
                  ))}
                </div>
              </div>
            </section>

            <section className="mint" id="payments-compliance">
              <div className="pair">
                <div>
                  <h2>{t("technology.title")}</h2>
                  {["ledger", "privacy", "payments"].map((item) => (
                    <p key={item}>
                      <strong>{t(`technology.${item}Title`)}. </strong>
                      {t(`technology.${item}Desc`)}
                    </p>
                  ))}
                </div>
                <div>
                  <h2>{t("paymentsCompliance.title")}</h2>
                  {[1, 2, 3].map((n) => (
                    <p key={n}>{t(`paymentsCompliance.body${n}`)}</p>
                  ))}
                  <Link href="/compliance">
                    {t("paymentsCompliance.readMore")}
                  </Link>
                </div>
              </div>
            </section>

            <section id="about">
              <div className="pair">
                <div className="story-photo">
                  <Image
                    src="/gallery/image-1.jpg"
                    alt=""
                    fill
                    sizes="(max-width: 800px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <div>
                  <h2>{t("about.title")}</h2>
                  <p>{t("about.desc1")}</p>
                  <p>{t("about.desc2")}</p>
                  <blockquote>
                    “{t("ceo.quote")}”
                    <cite>
                      {t("ceo.name")} · {t("ceo.title")}
                    </cite>
                  </blockquote>
                </div>
              </div>
            </section>

            <section className="mint">
              <div>
                <h2>{t("testimonials.title")}</h2>
                <div className="pair quotes">
                  {testimonials.map((member) => (
                    <blockquote key={member.name}>
                      “{member.text}”
                      <cite>
                        {member.name} · {member.location}
                      </cite>
                    </blockquote>
                  ))}
                </div>
              </div>
            </section>

            <section id="gallery">
              <div>
                <h2>{t("gallery.title")}</h2>
                <p>{t("gallery.subtitle")}</p>
                <div className="photos">
                  {Array.from({ length: 16 }, (_, i) => (
                    <div key={i}>
                      <Image
                        src={`/gallery/image-${i + 1}.jpg`}
                        alt=""
                        fill
                        sizes="(max-width: 800px) 50vw, 25vw"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section id="contact" className="mint">
              <div>
                <h2>{t("contact.title")}</h2>
                <p>{t("contact.subtitle")}</p>
                <div className="pair options">
                  <article>
                    <h3>{t("contact.signUpTitle")}</h3>
                    <p>{t("contact.signUpDesc")}</p>
                    <a className="action" href="https://app.menodao.org">
                      {t("contact.signUpCta")}
                    </a>
                  </article>
                  <article>
                    <h3>{t("contact.whatsappTitle")}</h3>
                    <p>{t("contact.whatsappDesc")}</p>
                    <a
                      className="action"
                      href="https://wa.me/254743178950?text=Hi%2C%20I%20want%20to%20join%20the%20MenoDAO%20WhatsApp%20community"
                    >
                      {t("contact.whatsappCta")}
                    </a>
                  </article>
                </div>
                <div className="contacts">
                  <a href={`https://wa.me/${companyInfo.whatsapp}`}>
                    {companyInfo.phone}
                  </a>
                  <a href={`mailto:${companyInfo.email}`}>
                    {companyInfo.email}
                  </a>
                  <span>{t("contact.locationCity")}</span>
                </div>
              </div>
            </section>
          </div>

          {/* Footer */}
          <footer className="bg-[#10372e] text-white py-12 md:py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* Top Section */}
              <div className="flex flex-col md:flex-row items-center justify-between mb-8 md:mb-12">
                <div className="flex items-center mb-4 md:mb-0">
                  <Image
                    width={48}
                    height={48}
                    unoptimized
                    src="/logo.png"
                    alt="MenoDAO Logo"
                    className="h-10 w-10 rounded-lg bg-white p-1 md:h-12 md:w-12"
                    onError={(e) => {
                      e.currentTarget.src = "/logo.svg";
                    }}
                  />
                </div>
                <p className="text-emerald-50/85 text-center md:text-left flex-1 mx-4">
                  {t("footer.tagline")}
                </p>
                <a
                  href="https://app.menodao.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 md:mt-0 px-6 py-3 bg-white hover:bg-emerald-50 text-emerald-950 font-semibold rounded-lg transition-colors duration-200 shadow-lg"
                >
                  {t("footer.launchApp")}
                </a>
              </div>

              {/* Social Icons */}
              <div className="flex items-center justify-center md:justify-start space-x-6 mb-8 md:mb-12">
                <a
                  href="https://wa.me/254743178950"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors duration-200"
                  aria-label="WhatsApp"
                >
                  <MessageCircle className="h-5 w-5 text-white" />
                </a>
                <a
                  href="https://tiktok.com/@yourfavdrpapi"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors duration-200"
                  aria-label="TikTok"
                >
                  <svg
                    className="h-5 w-5 text-white"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                  </svg>
                </a>
                <a
                  href="https://instagram.com/menodao"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors duration-200"
                  aria-label="Instagram"
                >
                  <Instagram className="h-5 w-5 text-white" />
                </a>
              </div>

              {/* Company Info & Copyright */}
              <div className="border-t border-white/20 pt-8">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-4">
                  <Link
                    href="/compliance"
                    className="text-sm text-emerald-50/85 hover:text-white underline underline-offset-4"
                  >
                    {t("footer.compliance")}
                  </Link>
                  <LanguageSwitcher className="border-gray-600 text-gray-300" />
                </div>
                <p className="text-sm md:text-base text-emerald-50/85 text-center">
                  {t("footer.copyright", { year: new Date().getFullYear() })}
                </p>
              </div>
            </div>
          </footer>
        </div>
      )}
    </I18nextProvider>
  );
}
