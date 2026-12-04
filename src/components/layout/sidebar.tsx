"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Grid,
  Home,
  Lightbulb,
  Mail,
  Megaphone,
  MessageCircle,
  Newspaper,
  PlusCircle,
  Rocket,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { cn } from "@/lib/utils";

const SIDEBAR_ITEMS = [
  { label: "Home", href: "/", icon: Home },
  { label: "Explore AI Tools", href: "/discover", icon: Compass },
  { label: "Recently Added", href: "/recently-added", icon: Rocket },
  { label: "Trending", href: "/trending", icon: Flame },
  { label: "Most Saved", href: "/most-saved", icon: Bookmark },
  { label: "Categories", href: "/categories", icon: Grid },
  { label: "Tasks", href: "/tasks", icon: Sparkles },
  { label: "AI Requests", href: "/requests", icon: Lightbulb },
  { label: "Submit AI Tool", href: "/submit-tool", icon: PlusCircle },
  { label: "Advertise", href: "/advertise", icon: Megaphone },
  { label: "Newsletter", href: "/newsletter", icon: Mail },
  { label: "Community", href: "/community", icon: Newspaper },
  { label: "Contact", href: "/contact", icon: MessageCircle },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const { user } = useApp();

  const renderLinks = (isMobile = false) => (
    <nav aria-label="Sidebar navigation" className="flex flex-col gap-1 p-3">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={isMobile ? onCloseMobile : undefined}
            title={collapsed && !isMobile ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[var(--text)] text-[var(--bg)] border border-transparent"
                : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)] border border-transparent"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <span className="truncate">{item.label}</span>
            )}
          </Link>
        );
      })}

      {user?.role === "admin" && (
        <Link
          href="/admin"
          onClick={isMobile ? onCloseMobile : undefined}
          className={cn(
            "mt-2 flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium border transition-colors",
            pathname.startsWith("/admin")
              ? "bg-[var(--text)] text-[var(--bg)] border-transparent"
              : "text-[var(--text)] border-[var(--border)] hover:bg-[var(--surface-secondary)]"
          )}
        >
          <Shield className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Admin Dashboard</span>}
        </Link>
      )}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col shrink-0 border-r border-[var(--border)] bg-[var(--surface)]/50 transition-all duration-200 sticky top-16 h-[calc(100vh-4rem)]",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div className="flex-1 overflow-y-auto">{renderLinks(false)}</div>
        <div className="p-2 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex w-full items-center justify-center rounded-lg p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse</span>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[var(--surface)] border-r border-[var(--border)] h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--border)]">
              <span className="font-bold text-[var(--text)]">
                Ai<span className="text-[#7657FF]">FOR</span>
                <span className="text-[#24C8B5]">ALL</span>
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(true)}</div>
          </aside>
        </div>
      )}
    </>
  );
}
