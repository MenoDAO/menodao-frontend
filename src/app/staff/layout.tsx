"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useStaffStore } from "@/lib/staff-store";
import { staffApi } from "@/lib/staff-api";
import {
  currentAppPath,
  currentCallbackUrl,
  resolveCallbackUrl,
  withCallbackUrl,
} from "@/lib/redirect";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { PasskeyEnrollPrompt } from "@/components/PasskeyEnrollPrompt";

const staffNavigation = [
  { href: "/staff", label: "Check-in" },
  { href: "/staff/appointments", label: "Appointments" },
  { href: "/staff/camps", label: "Clinics" },
  { href: "/staff/history", label: "History" },
  { href: "/staff/claims", label: "Claims" },
  { href: "/staff/communication", label: "Communication" },
  { href: "/staff/whatsapp", label: "WhatsApp" },
  { href: "/staff/settings", label: "Settings" },
];

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, staff, logout } = useStaffStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isPublicStaffRoute =
    pathname === "/staff/login" ||
    pathname === "/staff/security-check" ||
    pathname === "/staff/setup";

  useEffect(() => {
    if (!isAuthenticated && !isPublicStaffRoute) {
      router.push(withCallbackUrl("/staff/login", currentAppPath()));
      return;
    }
    if (isAuthenticated && pathname === "/staff/login") {
      router.push(resolveCallbackUrl(currentCallbackUrl(), "/staff"));
      return;
    }

    if (isAuthenticated && staffApi.getToken() && !isPublicStaffRoute) {
      staffApi.getProfile().catch((error: Error & { code?: string }) => {
        if (error.code === "CAPTCHA_REQUIRED") {
          router.push(withCallbackUrl("/staff/security-check", currentAppPath()));
          return;
        }
        console.error("Token validation failed:", error);
        logout();
        router.push(withCallbackUrl("/staff/login", currentAppPath()));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, pathname]);

  if (!isAuthenticated && !isPublicStaffRoute) {
    return null;
  }

  if (isPublicStaffRoute) {
    return <>{children}</>;
  }

  function handleLogout() {
    logout();
    staffApi.setToken(null);
    router.push("/staff/login");
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-900">
      <header className="border-b border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-16 items-center justify-between gap-4">
            <Link href="/staff" className="rounded text-lg font-semibold tracking-tight text-slate-950 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-white">
              MenoDAO <span className="font-medium text-slate-500 dark:text-slate-300">Staff</span>
            </Link>
            <div className="flex min-w-0 items-center gap-4">
              <span className="hidden truncate text-sm text-slate-600 dark:text-slate-300 sm:block">{staff?.fullName}</span>
              <button type="button" onClick={handleLogout} className="hidden min-h-11 shrink-0 rounded px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-200 dark:hover:bg-gray-700 sm:block">
                Sign out
              </button>
              <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen} aria-controls="staff-navigation"
                aria-label={mobileMenuOpen ? "Close staff menu" : "Open staff menu"}
                className="grid size-11 shrink-0 place-items-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-200 dark:hover:bg-gray-700 md:hidden">
                {mobileMenuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
              </button>
            </div>
          </div>
          <nav id="staff-navigation" aria-label="Staff navigation"
            className={`${mobileMenuOpen ? "flex" : "hidden"} flex-wrap gap-1 border-t border-slate-100 py-2 dark:border-gray-700 md:flex`}>
            {staffNavigation.map(({href, label}) => {
              const active = pathname === href || (href !== "/staff" && pathname.startsWith(href + "/"));
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-700 ${active
                    ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                    : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-gray-700"}`}>
                  {label}
                </Link>
              );
            })}
            <button type="button" onClick={handleLogout} className="min-h-11 rounded-md px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-200 dark:hover:bg-gray-700 sm:hidden">
              Sign out
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
      <PasskeyEnrollPrompt
        kind="staff"
        getOptions={() => staffApi.webauthnRegisterOptions()}
        verify={(credential, label) =>
          staffApi.webauthnRegisterVerify(credential, label)
        }
      />
    </div>
  );
}
