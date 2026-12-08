"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { X } from "lucide-react";

import { useAccess } from "@/lib/navigation/access";
import { ModeSwitch } from "@/components/layout/mode-switch";
import PortalHeader from "@/components/layout/portal-header";
import LogoutButton from "@/features/auth/components/logout-button";
import { NotificationBell } from "@/features/notifications/api/components/notification-bell";

function initials(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "")).toUpperCase() || "U";
}

export default function CoordinatorLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { getNavItems, mode, isSuperAdmin, me } = useAccess();
  const closeSidebar = () => setIsSidebarOpen(false);

  const navigation = getNavItems(mode).filter(
    (item) =>
      item.href === "/club-coordinator" ||
      item.href.startsWith("/club-coordinator/") ||
      item.href === "/announcement/coordinator",
  );

  const currentPage =
    pathname === "/club-coordinator/notifications"
      ? "Notifications"
      : pathname === "/announcement/coordinator"
        ? "Announcements"
        : navigation.find(
            (item) =>
              pathname === item.href ||
              (item.href !== "/club-coordinator" && pathname.startsWith(`${item.href}/`)),
          )?.label ?? "Dashboard";

  const userName = me?.user?.name ?? "User";

  return (
    <div className="min-h-screen bg-background text-text">
      {isSidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-72 flex-col border-r border-border bg-surface shadow-lg transition-transform duration-300 ease-in-out md:w-64 md:translate-x-0 md:shadow-none ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-xl font-bold text-primary-foreground">E</div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-text">EduNex</h1>
              <p className="text-caption text-text-muted">Coordinator Workspace</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
            className="rounded-lg p-2 text-text-muted transition hover:bg-secondary hover:text-text md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <p className="mb-3 px-3 text-caption font-semibold uppercase tracking-wider text-text-muted">Workspace</p>
          <nav className="flex flex-col gap-2">
            {navigation.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/club-coordinator" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeSidebar}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-label font-medium transition ${
                    active ? "bg-primary-subtle text-primary" : "text-text-muted hover:bg-secondary hover:text-text"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                  {active && <span className="ml-auto h-2 w-2 rounded-full bg-primary" />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border p-4">
          <LogoutButton
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:pointer-events-none disabled:opacity-50"
            label="Logout"
            showIcon
          />
        </div>
      </aside>

      <div className="min-w-0 md:ml-64">
        <PortalHeader
          title={currentPage}
          breadcrumb={`Club Coordinator / ${currentPage}`}
          onOpenMobileMenu={() => setIsSidebarOpen(true)}
          mobileMenuExpanded={isSidebarOpen}
          notifications={<NotificationBell role="coordinator" />}
          switchButton={<ModeSwitch />}
          userMenu={
            mode === "coordinator" || isSuperAdmin ? (
              <Link
                href="/club-coordinator/profile"
                className="flex items-center gap-2 rounded-xl p-1 transition hover:bg-secondary sm:gap-3"
              >
                <div className="hidden text-right sm:block">
                  <p className="text-label font-semibold text-text">{userName}</p>
                  <p className="text-caption text-text-muted">Club Coordinator</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-subtle font-bold text-primary">
                  {initials(userName)}
                </div>
              </Link>
            ) : null
          }
        />
        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
