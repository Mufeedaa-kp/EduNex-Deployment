"use client";

import { LogOut } from "lucide-react";

import { useRegisterHeaderSearch } from "@/components/layout/header-search";
import PortalHeader from "@/components/layout/portal-header";
import Button from "@/components/ui/button";
import { NotificationBell } from "@/features/notifications/api/components/notification-bell";

interface StudentHeaderProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  onOpenMobileMenu: () => void;
  canSwitchMode?: boolean;
  onSwitchMode?: () => void;
  onLogout: () => void;
  isSigningOut?: boolean;
}

export default function StudentHeader({
  search = "",
  onSearchChange,
  onOpenMobileMenu,
  canSwitchMode = false,
  onSwitchMode,
  onLogout,
  isSigningOut = false,
}: StudentHeaderProps) {
  useRegisterHeaderSearch(
    onSearchChange
      ? {
          value: search,
          onChange: onSearchChange,
          placeholder: "Search upcoming events",
        }
      : null,
  );

  return (
    <PortalHeader
      onOpenMobileMenu={onOpenMobileMenu}
      menuBreakpoint="lg"
      notifications={<NotificationBell role="student" />}
      switchButton={
        canSwitchMode && onSwitchMode ? (
          <Button
            type="button"
            size="md"
            onClick={onSwitchMode}
            className="rounded-xl bg-primary px-4 text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-md"
          >
            <span className="sm:hidden">Coordinator</span>
            <span className="hidden sm:inline">Switch to Coordinator</span>
          </Button>
        ) : null
      }
      actions={
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={onLogout}
          disabled={isSigningOut}
          className="rounded-xl border-primary/25 bg-white px-4 text-primary transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-primary-foreground hover:shadow-md"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          <span className="hidden sm:inline">{isSigningOut ? "Signing out..." : "Log out"}</span>
          <span className="sm:hidden">{isSigningOut ? "..." : "Log out"}</span>
        </Button>
      }
    />
  );
}
