"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { Menu, Search } from "lucide-react";

import { HeaderSearchSlot, useHeaderSearchContext } from "@/components/layout/header-search";
import Button from "@/components/ui/button";

type PortalHeaderProps = {
  title?: ReactNode;
  subtitle?: ReactNode;
  breadcrumb?: ReactNode;
  onOpenMobileMenu?: () => void;
  mobileMenuExpanded?: boolean;
  menuBreakpoint?: "md" | "lg";
  notifications?: ReactNode;
  switchButton?: ReactNode;
  actions?: ReactNode;
  userMenu?: ReactNode;
  className?: string;
};

export default function PortalHeader({
  title,
  subtitle,
  breadcrumb,
  onOpenMobileMenu,
  mobileMenuExpanded,
  menuBreakpoint = "md",
  notifications,
  switchButton,
  actions,
  userMenu,
  className = "",
}: PortalHeaderProps) {
  const { config } = useHeaderSearchContext();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const menuHiddenClass = menuBreakpoint === "lg" ? "lg:hidden" : "md:hidden";
  const hasTitleBlock = Boolean(title || subtitle || breadcrumb);

  return (
    <header
      className={`sticky top-0 z-30 box-border border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur ${className}`}
    >
      <div className="page-container flex h-[var(--topbar-height)] items-center gap-3 sm:gap-4">
        {onOpenMobileMenu ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuExpanded}
            onClick={onOpenMobileMenu}
            className={`shrink-0 rounded-xl border border-border text-text-muted hover:bg-secondary hover:text-text ${menuHiddenClass}`}
          >
            <Menu aria-hidden="true" className="h-5 w-5" />
          </Button>
        ) : null}

        {hasTitleBlock ? (
          <div className="min-w-0 flex-1">
            {breadcrumb ? (
              <p className="hidden truncate text-caption text-text-muted sm:block">
                {breadcrumb}
              </p>
            ) : null}
            {title ? <p className="truncate text-label font-bold text-text">{title}</p> : null}
            {subtitle ? (
              <p className="hidden truncate text-caption text-text-muted sm:block">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        <div className="ml-auto flex min-w-0 items-center justify-end gap-2 sm:gap-3">
          {config ? (
            <>
              <HeaderSearchSlot className="hidden w-[280px] min-w-0 md:block lg:w-[340px]" />
              <button
                type="button"
                aria-label={mobileSearchOpen ? "Close search" : "Open search"}
                aria-expanded={mobileSearchOpen}
                onClick={() => setMobileSearchOpen((v) => !v)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-text-muted transition hover:bg-secondary hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 md:hidden"
              >
                <Search aria-hidden="true" className="h-5 w-5" />
              </button>
            </>
          ) : null}
          {switchButton}
          {actions}
          {notifications}
          {userMenu}
        </div>
      </div>

      {config && mobileSearchOpen ? (
        <div className="page-container pb-3 md:hidden">
          <HeaderSearchSlot className="w-full" />
        </div>
      ) : null}
    </header>
  );
}
