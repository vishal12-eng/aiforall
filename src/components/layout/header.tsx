"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  ChevronUp,
  GitCompare,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { AiForAllLogo } from "@/components/brand/logo";
import { useApp } from "@/components/providers/app-provider";
import { SmartSearch } from "@/components/search/smart-search";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const DESKTOP_NAV = [
  { label: "Discover", href: "/discover" },
  { label: "Categories", href: "/categories" },
  { label: "Trending", href: "/trending" },
  { label: "Recently Added", href: "/recently-added" },
  { label: "Free AI Tools", href: "/free-tools" },
  { label: "Submit AI Tool", href: "/submit-tool" },
];

export function Header({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    setUser,
    theme,
    toggleTheme,
    freeMode,
    toggleFreeMode,
    favoriteIds,
    compareSlugs,
    notifications,
    unreadCount,
    markNotificationsRead,
    toast,
  } = useApp();

  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUserMenuOpen(false);
    toast("Signed out", "info");
    router.refresh();
  };

  const handleFreeModeClick = () => {
    const next = !freeMode;
    toggleFreeMode();
    toast(
      next
        ? "Free Mode enabled — showing Free & Open Source AI tools"
        : "Free Mode disabled",
      "info"
    );
    if (next) {
      if (pathname === "/discover" || pathname === "/tools") {
        router.push(`${pathname}?free=true`);
      } else if (pathname === "/") {
        router.push("/free-tools");
      }
    } else if (pathname === "/discover" || pathname === "/tools") {
      router.push(pathname);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 h-16 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="flex h-full items-center justify-between gap-3 lg:gap-4 px-3 sm:px-4 lg:px-6">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-1.5 sm:p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)] cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <AiForAllLogo />
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-0.5 min-w-0"
          >
            {DESKTOP_NAV.map((item) => {
              const active = pathname.startsWith(item.href);
              const wideOnly =
                item.href === "/recently-added" || item.href === "/submit-tool";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "px-2.5 py-1.5 rounded-lg text-xs 2xl:text-sm font-medium transition-colors whitespace-nowrap",
                    wideOnly ? "hidden 2xl:inline-flex" : "inline-flex",
                    active
                      ? "bg-[var(--surface-secondary)] text-[var(--text)]"
                      : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)]/60"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Quick search"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 sm:px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] hover:border-[#7957FF]/60 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={handleFreeModeClick}
              aria-pressed={freeMode}
              title="Filter for Free & Open Source tools"
              className={cn(
                "hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                freeMode
                  ? "border-[#20D5F2] bg-[#20D5F2]/15 text-[#20D5F2]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Free Mode</span>
            </button>

            {compareSlugs.length > 0 && (
              <Link
                href="/compare"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#7957FF]/40 bg-[#7957FF]/15 px-2.5 py-1.5 text-xs font-medium text-[#A78BFA]"
              >
                <GitCompare className="h-3.5 w-3.5" />
                <span>Compare ({compareSlugs.length})</span>
              </Link>
            )}

            <Link
              href="/favorites"
              aria-label="Saved Tools"
              title="Saved Tools"
              className="hidden sm:inline-flex relative rounded-lg p-1.5 sm:p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)] transition-colors"
            >
              <Bookmark className="h-4 w-4" />
              {favoriteIds.size > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7957FF] px-1 text-[10px] font-semibold text-white">
                  {favoriteIds.size}
                </span>
              )}
            </Link>

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  if (!notifOpen && unreadCount > 0) {
                    markNotificationsRead();
                  }
                }}
                aria-label="Notifications"
                className="relative rounded-lg p-1.5 sm:p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#20D5F2]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-2xl z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border)]">
                    <span className="text-xs font-semibold text-[var(--text)]">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {!user ? (
                    <p className="text-xs text-[var(--muted)] py-3 text-center">
                      <Link
                        href="/login"
                        onClick={() => setNotifOpen(false)}
                        className="text-[#7957FF] hover:underline"
                      >
                        Sign in
                      </Link>{" "}
                      to receive submission and platform updates.
                    </p>
                  ) : notifications.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] py-3 text-center">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.link || "/"}
                          onClick={() => setNotifOpen(false)}
                          className="block rounded-lg p-2 hover:bg-[var(--surface-secondary)] transition-colors"
                        >
                          <div className="text-xs font-medium text-[var(--text)]">
                            {n.title}
                          </div>
                          <div className="text-xs text-[var(--muted)] mt-0.5">
                            {n.message}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="rounded-lg p-1.5 sm:p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((p) => !p)}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[#7957FF] transition-colors cursor-pointer"
                >
                  <User className="h-3.5 w-3.5 text-[#7957FF]" />
                  <span className="hidden sm:inline max-w-[100px] truncate">
                    {user.name}
                  </span>
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-2xl z-50">
                    <div className="px-3 py-2 border-b border-[var(--border)] mb-1">
                      <p className="text-xs font-semibold text-[var(--text)] truncate">
                        {user.name}
                      </p>
                      <p className="text-[11px] text-[var(--muted)] truncate">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--text)] hover:bg-[var(--surface-secondary)]"
                    >
                      <User className="h-3.5 w-3.5" />
                      My Dashboard & Saved
                    </Link>
                    {user.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#20D5F2] hover:bg-[var(--surface-secondary)]"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Admin Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link href="/signup" className="hidden sm:block">
                  <Button size="sm">Signup</Button>
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-label="Open directory menu"
              className="agency-menu-pill"
            >
              <span>Menu</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full navigation menu"
          className="agency-drawer-overlay"
        >
          <div className="agency-drawer-header">
            <div onClick={() => setDrawerOpen(false)}>
              <AiForAllLogo />
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close directory menu"
              className="agency-menu-pill"
            >
              <span>Close</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <nav aria-label="Fullscreen drawer navigation" className="agency-drawer-nav">
            {[
              { label: "All AI Tools", href: "/tools" },
              { label: "Categories", href: "/categories" },
              { label: "Explore by Task", href: "/tasks" },
              { label: "Free & Open Source", href: "/free-tools" },
              { label: "Get in Touch", href: "/contact" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className="agency-drawer-link"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="agency-drawer-footer">
            <span>© {new Date().getFullYear()} AiFORALL. Discover AI. Unlock Possibilities.</span>
            <span>2,780+ verified tools across 91 categories</span>
          </div>
        </div>
      )}

      <Dialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search AiFORALL"
        description="Search by task, tool name, or category."
        className="max-w-2xl"
      >
        <SmartSearch mode="auto" size="md" />
      </Dialog>
    </>
  );
}
