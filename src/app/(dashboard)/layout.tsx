"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { currentAppPath, withCallbackUrl } from "@/lib/redirect";
import {
  Home,
  CreditCard,
  FileText,
  MapPin,
  History,
  User,
  LogOut,
  Menu,
  X,
  ClipboardList,
  Trophy,
  Calendar,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import NotificationPrompt from "./dashboard/NotificationPrompt";
import DashboardFirstVisitFlow from "./dashboard/DashboardFirstVisitFlow";
import MemberPasskeyEnrollPrompt from "./dashboard/MemberPasskeyEnrollPrompt";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import i18n, { detectLocale, useTranslation } from "@/lib/i18n";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";

const navItemDefs = [
  { href: "/dashboard", labelKey: "nav.dashboard", icon: Home, dataTour: "tour-nav-dashboard" },
  {
    href: "/dashboard/subscription",
    labelKey: "nav.myPackage",
    icon: CreditCard,
    dataTour: "tour-nav-subscription",
  },
  { href: "/dashboard/claims", labelKey: "nav.claims", icon: FileText, dataTour: "tour-nav-claims" },
  {
    href: "/dashboard/history",
    labelKey: "nav.visits",
    icon: ClipboardList,
    dataTour: "tour-nav-history",
  },
  { href: "/dashboard/champion", labelKey: "nav.champion", icon: Trophy, dataTour: "tour-nav-champion" },
  { href: "/dashboard/camps", labelKey: "nav.findClinic", icon: MapPin, dataTour: "tour-nav-camps" },
  {
    href: "/dashboard/appointments",
    labelKey: "nav.appointments",
    icon: Calendar,
    dataTour: "tour-nav-appointments",
  },
  {
    href: "/dashboard/transactions",
    labelKey: "nav.activity",
    icon: History,
    dataTour: "tour-nav-activity",
  },
  { href: "/dashboard/profile", labelKey: "nav.profile", icon: User, dataTour: "tour-nav-profile" },
];

function DashboardLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, member, logout } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(withCallbackUrl("/login", currentAppPath()));
    }
  }, [isAuthenticated, isLoading, router]);

  // Apply locale from member preference on mount
  useEffect(() => {
    const locale = detectLocale(member?.preferredLanguage);
    i18n.changeLanguage(locale);
  }, [member?.preferredLanguage]);

  if (isLoading || !isAuthenticated) {
    return null;
  }

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      {/* Top Navigation */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link
              href="/dashboard"
              className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-emerald-700 dark:focus-visible:outline-emerald-400"
            >
              <img src="/logo.png" alt="" className="size-9 rounded-md bg-white p-1" />
              <span className="text-lg font-semibold tracking-tight text-gray-950 dark:text-white">
                MenoDAO
              </span>
            </Link>

            {/* User Menu */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Desktop: Show user info and logout */}
              <div className="hidden md:flex items-center gap-2">
                <div className="text-right">
                  <p className="text-xs font-medium text-gray-900 dark:text-white leading-tight">
                    {member?.fullName || "Member"}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-tight">
                    {member?.phoneNumber}
                  </p>
                </div>
                {/* Subtle language switcher — blends with header */}
                <select
                  onChange={(e) => {
                    const locale = e.target.value as "en" | "sw";
                    i18n.changeLanguage(locale);
                    localStorage.setItem("menodao_preferred_language", locale);
                    api
                      .updateProfile({ preferredLanguage: locale })
                      .catch(() => {});
                  }}
                  defaultValue={
                    typeof window !== "undefined"
                      ? localStorage.getItem("menodao_preferred_language") ||
                        "en"
                      : "en"
                  }
                  className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-0 rounded px-1.5 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  aria-label="Select language"
                >
                  <option value="en">EN</option>
                  <option value="sw">SW</option>
                </select>
                <ThemeToggle />
                <button
                  onClick={handleLogout}
                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
                  title={t("nav.logout")}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile: Theme Toggle */}
              <div className="md:hidden">
                <ThemeToggle />
              </div>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700 rounded-lg"
                aria-label={t("nav.menu")}
                aria-expanded={mobileMenuOpen}
                aria-controls="member-mobile-nav"
              >
                {mobileMenuOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>
          <nav aria-label="Member navigation" className="hidden md:flex items-center flex-wrap gap-1 border-t border-slate-100 py-2 dark:border-gray-700">
            {navItemDefs.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  data-tour={item.dataTour}
                  className={`flex min-h-10 items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                    isActive
                      ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {t(item.labelKey)}
                </Link>
              );
            })}
          </nav>

        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <nav id="member-mobile-nav" aria-label="Member navigation" className="md:hidden max-h-[65vh] overflow-y-auto border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 py-2">
            {/* User Info */}
            <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 mb-2">
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                {member?.fullName || "Member"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {member?.phoneNumber}
              </p>
            </div>

            {navItemDefs.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  data-tour={item.dataTour}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${
                    isActive
                      ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {t(item.labelKey)}
                </Link>
              );
            })}

            {/* Logout Button */}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                handleLogout();
              }}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border-t border-gray-100 dark:border-gray-700 mt-2"
            >
              <LogOut className="w-5 h-5" />
              {t("nav.logout")}
            </button>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {children}
      </main>

      {/* Footer language switcher */}
      <footer className="border-t border-gray-200 dark:border-gray-700 py-4">
        <div className="w-full mx-auto px-3 sm:px-4 lg:px-6 flex items-center justify-center gap-3">
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {t("common.language")}:
          </span>
          <LanguageSwitcher />
        </div>
      </footer>

      {/* First visit: confirm language, then onboarding (see DashboardFirstVisitFlow) */}
      <DashboardFirstVisitFlow setMobileNavOpen={setMobileMenuOpen} />

      <MemberPasskeyEnrollPrompt />

      {/* Notification Permission Prompt */}
      <NotificationPrompt />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <I18nextProvider i18n={i18n}>
      <DashboardLayoutInner>{children}</DashboardLayoutInner>
    </I18nextProvider>
  );
}
