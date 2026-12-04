"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { NotificationItem, Profile } from "@/types/database";

interface ToastMessage {
  id: string;
  title: string;
  variant: "success" | "error" | "info";
}

interface AppContextValue {
  user: Profile | null;
  setUser: (user: Profile | null) => void;
  refreshUser: () => Promise<void>;
  theme: "dark" | "light";
  toggleTheme: () => void;
  freeMode: boolean;
  toggleFreeMode: () => void;
  favoriteIds: Set<string>;
  toggleFavorite: (toolId: string) => Promise<boolean>;
  compareSlugs: string[];
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationsRead: () => Promise<void>;
  toast: (title: string, variant?: ToastMessage["variant"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  initialUser,
  initialFavoriteIds,
  children,
}: {
  initialUser: Profile | null;
  initialFavoriteIds: string[];
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<Profile | null>(initialUser);
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [freeMode, setFreeMode] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(
    () => new Set(initialFavoriteIds)
  );
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback(
    (title: string, variant: ToastMessage["variant"] = "info") => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, title, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Sync local preferences on mount
  useEffect(() => {
    queueMicrotask(() => {
      const savedTheme = localStorage.getItem("aiforall_theme");
      const next = savedTheme === "dark" ? "dark" : "light";
      setTheme(next);
      document.documentElement.classList.remove("dark", "light");
      document.documentElement.classList.add(next);

      const savedFree = localStorage.getItem("aiforall_free_mode") === "true";
      setFreeMode(savedFree);

      try {
        const savedCompare = JSON.parse(
          localStorage.getItem("aiforall_compare") || "[]"
        );
        if (Array.isArray(savedCompare)) {
          setCompareSlugs(savedCompare.slice(0, 3));
        }
      } catch {
        // ignore
      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      if (!user) {
        if (active) {
          setNotifications([]);
          setUnreadCount(0);
        }
        return;
      }
      try {
        const res = await fetch("/api/notifications");
        if (res.ok && active) {
          const data = await res.json();
          setNotifications(data.notifications ?? []);
          setUnreadCount(data.unreadCount ?? 0);
        }
      } catch {
        // ignore
      }
    };
    void loadNotifications();
    return () => {
      active = false;
    };
  }, [user]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        if (data.user) {
          const favRes = await fetch("/api/favorites");
          if (favRes.ok) {
            const favData = await favRes.json();
            setFavoriteIds(new Set(favData.favoriteIds ?? []));
          }
        } else {
          setFavoriteIds(new Set());
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("aiforall_theme", next);
      document.documentElement.classList.remove("dark", "light");
      document.documentElement.classList.add(next);
      return next;
    });
  }, []);

  const toggleFreeMode = useCallback(() => {
    setFreeMode((prev) => {
      const next = !prev;
      localStorage.setItem("aiforall_free_mode", String(next));
      return next;
    });
  }, []);

  const toggleFavorite = useCallback(
    async (toolId: string) => {
      if (!user) {
        toast("Sign in to save AI tools to your profile.", "info");
        return false;
      }

      const wasSaved = favoriteIds.has(toolId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.delete(toolId);
        else next.add(toolId);
        return next;
      });

      try {
        const res = await fetch("/api/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tool_id: toolId }),
        });
        if (!res.ok) throw new Error("Failed to update bookmark");
        const data = await res.json();
        toast(
          data.saved ? "Saved to your AI bookmarks" : "Removed from bookmarks",
          "success"
        );
        return Boolean(data.saved);
      } catch {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.add(toolId);
          else next.delete(toolId);
          return next;
        });
        toast("Could not update bookmark.", "error");
        return wasSaved;
      }
    },
    [favoriteIds, toast, user]
  );

  const toggleCompare = useCallback(
    (slug: string) => {
      setCompareSlugs((prev) => {
        let next: string[];
        if (prev.includes(slug)) {
          next = prev.filter((s) => s !== slug);
          toast("Removed from comparison", "info");
        } else if (prev.length >= 3) {
          toast("You can compare up to 3 tools at once.", "info");
          return prev;
        } else {
          next = [...prev, slug];
          toast("Added to Compare queue", "success");
        }
        localStorage.setItem("aiforall_compare", JSON.stringify(next));
        return next;
      });
    },
    [toast]
  );

  const clearCompare = useCallback(() => {
    setCompareSlugs([]);
    localStorage.removeItem("aiforall_compare");
  }, []);

  const markNotificationsRead = useCallback(async () => {
    if (!user) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", { method: "PATCH" }).catch(() => {});
  }, [user]);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        refreshUser,
        theme,
        toggleTheme,
        freeMode,
        toggleFreeMode,
        favoriteIds,
        toggleFavorite,
        compareSlugs,
        toggleCompare,
        clearCompare,
        notifications,
        unreadCount,
        markNotificationsRead,
        toast,
      }}
    >
      {children}
      <div
        className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm shadow-xl"
          >
            {t.variant === "success" && (
              <CheckCircle2 className="h-4 w-4 text-[#24C8B5] shrink-0" />
            )}
            {t.variant === "error" && (
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
            )}
            {t.variant === "info" && (
              <Info className="h-4 w-4 text-[#7657FF] shrink-0" />
            )}
            <span className="flex-1 text-[var(--text)]">{t.title}</span>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== t.id))
              }
              className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
