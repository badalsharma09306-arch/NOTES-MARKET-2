"use client";

import { memo, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookMarked,
  Bot,
  Compass,
  FileUp,
  FolderOpen,
  Heart,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import type { Profile } from "@/types/database";

interface DashboardShellProps {
  profile: Profile | null;
  email: string;
  isAdmin: boolean;
  unreadNotifications: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/explore", label: "Explore Notes", icon: Compass },
  { href: "/upload", label: "Upload Notes", icon: FileUp },
  { href: "/my-uploads", label: "My Uploads", icon: FolderOpen },
  { href: "/my-library", label: "My Library", icon: BookMarked },
  { href: "/assistant", label: "AI Study Assistant", icon: Bot },
  { href: "/favorites", label: "Favorites", icon: Heart },
  { href: "/purchases", label: "Purchase History", icon: Receipt },
  { href: "/earnings", label: "My Earnings", icon: IndianRupee },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

interface SidebarContentProps {
  pathname: string;
  isAdmin: boolean;
  unreadNotifications: number;
  displayName: string;
  subtitle: string;
  onNavigate?: (href: string) => void;
  onLogout: () => void;
}

const SidebarContent = memo(function SidebarContent({
  pathname,
  isAdmin,
  unreadNotifications,
  displayName,
  subtitle,
  onNavigate,
  onLogout,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-5">
      <div>
        <div className="px-3 pb-5">
          <Logo href="/dashboard" size="sm" showTagline />
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => onNavigate?.(item.href)}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  active
                    ? "bg-violet-50 text-violet-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon
                    className={cn(
                      "h-4 w-4",
                      active ? "text-violet-600" : "text-slate-400"
                    )}
                  />
                  {item.label}
                </span>
                {item.href === "/notifications" && unreadNotifications > 0 && (
                  <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unreadNotifications}
                  </span>
                )}
              </Link>
            );
          })}

          {isAdmin && (
            <div className="pt-3">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Administration
              </div>
              <Link
                href="/admin"
                prefetch={false}
                onClick={() => onNavigate?.("/admin")}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  pathname.startsWith("/admin")
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <ShieldAlert className="h-4 w-4 text-blue-600" />
                Admin Panel
              </Link>
            </div>
          )}
        </nav>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <div className="mb-3 flex items-center gap-2.5 px-2">
          <div className="gradient-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );
});

export function DashboardShell({
  profile,
  email,
  isAdmin,
  unreadNotifications,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  // Safety guard: never leave the top loading bar stuck if a mobile network request drops
  useEffect(() => {
    if (!pendingHref) return;
    const t = setTimeout(() => setPendingHref(null), 6000);
    return () => clearTimeout(t);
  }, [pendingHref]);

  const handleNavigate = useCallback(
    (href: string) => {
      if (href !== pathname) {
        setPendingHref(href);
      }
      setSidebarOpen(false);
    },
    [pathname]
  );

  const handleLogout = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }, [router]);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  const displayName = profile?.full_name || email.split("@")[0] || "Student";
  const subtitle = profile?.university || email;

  return (
    <div className="flex min-h-screen bg-[#fafbfd]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent
            pathname={pendingHref || pathname}
            isAdmin={isAdmin}
            unreadNotifications={unreadNotifications}
            displayName={displayName}
            subtitle={subtitle}
            onNavigate={handleNavigate}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={closeSidebar}
          />
          <div className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            <button
              type="button"
              onClick={closeSidebar}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent
              pathname={pendingHref || pathname}
              isAdmin={isAdmin}
              unreadNotifications={unreadNotifications}
              displayName={displayName}
              subtitle={subtitle}
              onNavigate={handleNavigate}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {pendingHref && (
          <div className="fixed left-0 right-0 top-0 z-50 h-1 overflow-hidden bg-violet-100">
            <div className="gradient-bg h-full w-2/3 animate-pulse rounded-r-full" />
          </div>
        )}
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-xl border border-slate-200 p-2 text-slate-700"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Logo href="/dashboard" size="sm" />
          <Link
            href="/upload"
            className="gradient-bg rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
          >
            + Upload
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-2.5 sm:p-6 lg:p-8">
          {children}
        </main>
        <footer className="border-t border-slate-200/70 bg-white/70 px-6 py-3 text-center text-xs text-slate-500">
          NotesMarket — <span className="font-semibold text-slate-700">Special Credit: Badal Sharma</span>
        </footer>
      </div>
    </div>
  );
}
