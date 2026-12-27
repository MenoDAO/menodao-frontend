"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAdminStore } from "@/lib/admin-store";
import { currentAppPath, withCallbackUrl } from "@/lib/redirect";
import {
  Users,
  CreditCard,
  Bell,
  Settings,
  LogOut,
  Shield,
  Menu,
  X,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  Wallet,
  HeartPulse,
  Landmark,
  Wrench,
  ClipboardList,
  ClipboardCheck,
  BookOpen,
  FileCheck2,
  MessageCircle,
  MessagesSquare,
  Mic,
  Ticket,
  Smartphone,
  Mail,
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PasskeyManager } from "@/components/PasskeyManager";
import { PasskeyEnrollPrompt } from "@/components/PasskeyEnrollPrompt";
import { adminApi } from "@/lib/admin-api";

const navGroups = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Care Intelligence", icon: HeartPulse },
      { href: "/admin/data-room", label: "Impact Room", icon: Landmark },
      { href: "/admin/metrics", label: "Site traffic", icon: BarChart3 },
    ],
  },
  {
    label: "Care operations",
    items: [
      { href: "/admin/operations", label: "Operations", icon: Wrench },
      { href: "/admin/booking", label: "Booking setup", icon: CalendarDays },
      { href: "/admin/clinics", label: "Clinics", icon: Building2 },
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/vouchers", label: "Care vouchers", icon: Ticket },
      { href: "/admin/field-data", label: "Field data intake", icon: ClipboardCheck },
    ],
  },
  {
    label: "Communications",
    items: [
      { href: "/admin/mail", label: "Email", icon: Mail },
      { href: "/admin/conversations", label: "Conversations", icon: MessagesSquare },
      { href: "/admin/whatsapp", label: "Dr. Papi WhatsApp", icon: MessageCircle },
      { href: "/admin/clinic-whatsapp", label: "Clinic WhatsApp", icon: Smartphone },
      { href: "/admin/alerts", label: "Alerts", icon: Bell },
      { href: "/admin/voice-metrics", label: "Voice metrics", icon: Mic },
      { href: "/admin/brand-context", label: "Brand Context", icon: BookOpen },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/admin/payments", label: "Payments", icon: CreditCard },
      { href: "/admin/withdrawals", label: "Withdrawals", icon: Wallet },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/admin/grants", label: "Grant Engine", icon: FileCheck2 },
      { href: "/admin/foundation", label: "Foundation site", icon: BookOpen },
      { href: "/admin/audit", label: "Operations log", icon: ClipboardList, superAdminOnly: true },
      { href: "/admin/admins", label: "Admin users", icon: Shield, superAdminOnly: true },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
] as const;

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, admin, logout } = useAdminStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const isActiveRoute = (href: string) => href === "/admin"
    ? pathname === href || pathname.startsWith("/admin/care-intelligence")
    : pathname === href || pathname.startsWith(`${href}/`);
  const authRestored = useSyncExternalStore(
    (notify) => useAdminStore.persist.onFinishHydration(notify),
    () => useAdminStore.persist.hasHydrated(),
    () => false,
  );
  const signingOut = useRef(false);
  const [manageDevices, setManageDevices] = useState(false);
  const grants = useQuery({
    queryKey: ["grant-access", admin?.id],
    queryFn: () => adminApi.grantAccess(),
    enabled: authRestored && isAuthenticated && Boolean(admin?.id),
    staleTime: 30000, retry: false,
  });
  const mailboxes = useQuery({
    queryKey: ["admin-mail", admin?.id, "mailboxes"],
    queryFn: () => adminApi.listMailboxes(),
    enabled: !admin?.grantOnly && authRestored && isAuthenticated && pathname !== "/admin/login" && Boolean(admin?.id),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  });


  useEffect(() => {
    // Don't redirect if we're on the login page
    if (!authRestored || pathname === "/admin/login") {
      return;
    }

    if(isAuthenticated&&admin?.grantOnly&&pathname!=="/admin/grants"){
      router.replace("/admin/grants")
      return
    }
    if (isAuthenticated) signingOut.current = false;
    if (!isAuthenticated && !signingOut.current) {
      router.replace(withCallbackUrl("/admin/login", currentAppPath()));
    }
  }, [authRestored, isAuthenticated, pathname, router,admin?.grantOnly]);

  // Render login page without the admin layout
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  // Show loading while checking auth
  if (!authRestored || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
      </div>
    );
  }

  const handleLogout = () => {
    signingOut.current = true;
    logout();
    router.replace(admin?.grantOnly ? "/admin/login?method=phone" : "/admin/login");
  };

  if(admin?.grantOnly)return <div className="min-h-screen bg-gray-900 text-white">
    <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 border-b border-gray-700"><span>{admin.username}</span><button onClick={handleLogout} className="text-emerald-300">Sign out</button></div>
    <main className="px-4 py-6">
      {grants.data?.founder && (
        <details className="mx-auto mb-3 max-w-[68rem]" onToggle={e => setManageDevices(e.currentTarget.open)}>
          <summary className="cursor-pointer py-2 text-sm font-medium text-emerald-300">Face ID and passkeys</summary>
          {manageDevices && <PasskeyManager
            kind="founder"
            tone="dark"
            queryKey={`grant-founder-${admin.id}`}
            list={() => adminApi.listPasskeys()}
            getOptions={() => adminApi.webauthnRegisterOptions()}
            verify={(credential, label) => adminApi.webauthnRegisterVerify(credential, label)}
            remove={(id) => adminApi.deletePasskey(id)}
          />}
        </details>
      )}
      {pathname==="/admin/grants"&&children}
    </main>
    {grants.data?.founder && (
      <PasskeyEnrollPrompt
        kind="founder"
        tone="dark"
        getOptions={() => adminApi.webauthnRegisterOptions()}
        verify={(credential, label) => adminApi.webauthnRegisterVerify(credential, label)}
      />
    )}
  </div>
  return (
    <div className="h-screen bg-gray-900 flex overflow-hidden">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50 h-screen w-64 shrink-0 bg-gray-800 border-r border-gray-700 transform motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out ${
          sidebarOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible lg:translate-x-0"
        }`}
      >
        <div className="flex flex-col h-full min-h-0">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-gray-700">
            <div className="flex items-center gap-2">
              <Shield className="w-8 h-8 text-emerald-500" />
              <span className="font-bold text-white text-lg">
              MenoDAO Care
              </span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              aria-label="Close admin navigation"
              className="lg:hidden p-2 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav id="admin-navigation" aria-label="Admin navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navGroups.map(({ label, items }, index) => {
              const activeGroup = items.some(({ href }) => isActiveRoute(href));
              const expanded = expandedGroups[label] ?? (index === 0 || activeGroup);
              const groupId = `admin-navigation-group-${index}`;

              return (
                <section key={label} aria-label={label}>
                  <h2>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={groupId}
                      onClick={() => setExpandedGroups((groups) => ({ ...groups, [label]: !expanded }))}
                      className="flex min-h-10 w-full items-center justify-between rounded-md px-3 text-left text-xs font-semibold text-gray-300 hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-emerald-400"
                    >
                      {label}
                      <ChevronDown aria-hidden className={`size-4 ${expanded ? "" : "-rotate-90"}`} />
                    </button>
                  </h2>
                  <ul id={groupId} hidden={!expanded}>
                    {items.map((item) => {
                      const { href, icon: Icon } = item;
                      if (href === "/admin/grants" && !grants.data?.allowed && !grants.data?.manageSettings) return null;
                      if (href === "/admin/mail" && !mailboxes.data?.length) return null;
                      if ("superAdminOnly" in item && item.superAdminOnly && admin?.role !== "SUPER_ADMIN") return null;
                      const active = isActiveRoute(href);

                      return (
                        <li key={href}>
                          <Link
                            href={href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => setSidebarOpen(false)}
                            className={`flex min-h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                              active
                                ? "bg-emerald-950 text-emerald-200"
                                : "text-gray-300 hover:bg-gray-700 hover:text-white"
                            }`}
                          >
                            <Icon aria-hidden className="size-4 shrink-0" />
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </nav>

          {/* User section */}
          <div className="p-4 border-t border-gray-700">
            <div className="flex items-center gap-3 px-3 py-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center">
                <span className="text-white font-semibold text-sm">
                  {admin?.username?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {admin?.username}
                </p>
                <p className="text-xs text-gray-400">
                  {admin?.role === "CUSTOMER_SERVICE"
                    ? "Customer Service"
                    : "Administrator"}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-700 transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center h-16 px-4 bg-gray-800 border-b border-gray-700">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin navigation"
            aria-expanded={sidebarOpen}
            aria-controls="admin-navigation"
            className="p-2 text-gray-400 hover:text-white"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2 ml-3">
            <Shield className="w-6 h-6 text-emerald-500" />
            <span className="font-bold text-white">Admin</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 min-h-0 p-4 lg:p-6 overflow-auto">{children}</main>
      </div>
      <PasskeyEnrollPrompt
        kind="admin"
        tone="dark"
        getOptions={() => adminApi.webauthnRegisterOptions()}
        verify={(credential, label) =>
          adminApi.webauthnRegisterVerify(credential, label)
        }
      />
    </div>
  );
}
