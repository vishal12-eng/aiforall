"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  FolderOpen,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { ToolLogo } from "@/components/tools/tool-logo";
import type { Category, TaskItem, Tool } from "@/types/database";

const POPULAR_SEARCHES = [
  "Create YouTube thumbnails",
  "Build a website without coding",
  "Generate realistic videos",
  "Automate my business",
  "AI Coding",
  "Free Voice Generator",
];

export function SmartSearch({
  initialQuery = "",
  placeholder = "What do you want to do with AI?",
  mode = "auto",
  size = "lg",
}: {
  initialQuery?: string;
  placeholder?: string;
  mode?: "auto" | "tasks" | "discover";
  size?: "md" | "lg";
}) {
  const router = useRouter();
  const { freeMode } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [results, setResults] = useState<{
    tools: Tool[];
    categories: Category[];
    tasks: TaskItem[];
  }>({ tools: [], categories: [], tasks: [] });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = JSON.parse(
          localStorage.getItem("aiforall_recent_searches") || "[]"
        );
        if (Array.isArray(saved)) setRecent(saved.slice(0, 5));
      } catch {
        // ignore
      }
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (freeMode) params.set("free", "true");
        const res = await fetch(`/api/search?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
        }
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query, open, freeMode]);

  const saveRecent = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const updated = [trimmed, ...recent.filter((r) => r !== trimmed)].slice(0, 5);
    setRecent(updated);
    localStorage.setItem("aiforall_recent_searches", JSON.stringify(updated));
  };

  const navigateSearch = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      router.push("/discover");
      return;
    }
    saveRecent(trimmed);
    setOpen(false);

    const looksLikeTask =
      mode === "tasks" ||
      (mode === "auto" && trimmed.split(/\s+/).length >= 4);

    if (looksLikeTask) {
      router.push(`/tasks?q=${encodeURIComponent(trimmed)}`);
    } else {
      const params = new URLSearchParams({ q: trimmed });
      if (freeMode) params.set("free", "true");
      router.push(`/discover?${params.toString()}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateSearch(query);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors focus-within:border-[#7657FF] ${
          size === "lg" ? "p-2 pl-4 shadow-lg" : "p-1.5 pl-3"
        }`}
      >
        <Search className="h-5 w-5 text-[var(--muted)] shrink-0" />
        <input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full bg-transparent text-sm sm:text-base text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#7657FF] hover:bg-[#6443F5] text-white font-medium text-sm px-4 py-2.5 shrink-0 transition-colors cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">Find AI</span>
        </button>
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl max-h-[75vh] overflow-y-auto">
          {!query.trim() && (
            <div className="space-y-4">
              {recent.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Recent Searches
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => navigateSearch(item)}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text)] hover:border-[#7657FF] transition-colors cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
                  Popular Task Searches
                </p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => navigateSearch(item)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] hover:border-[#24C8B5] transition-colors cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {query.trim() && (
            <div className="space-y-4">
              {results.tools.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2 flex items-center gap-1.5">
                    <Wrench className="h-3.5 w-3.5" /> Matching AI Tools
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.tools.map((tool) => (
                      <Link
                        key={tool.id}
                        href={`/tools/${tool.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-3 rounded-xl p-2 hover:bg-[var(--surface-secondary)] transition-colors"
                      >
                        <ToolLogo
                          name={tool.name}
                          logoUrl={tool.logo_url}
                          logoStatus={tool.logo_status}
                          altText={tool.logo_alt_text}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--text)] truncate">
                            {tool.name}
                          </div>
                          <div className="text-xs text-[var(--muted)] truncate">
                            {tool.category_name} · {tool.pricing_model}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.tasks.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> Matching Tasks
                  </p>
                  <div className="space-y-1">
                    {results.tasks.map((task) => (
                      <Link
                        key={task.id}
                        href={`/tasks/${task.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-[var(--text)] hover:bg-[var(--surface-secondary)]"
                      >
                        <span>{task.name}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--muted)]" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results.categories.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2 flex items-center gap-1.5">
                    <FolderOpen className="h-3.5 w-3.5" /> Categories
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {results.categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        onClick={() => setOpen(false)}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text)] hover:border-[#7657FF]"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigateSearch(query)}
                  className="text-xs font-medium text-[#7657FF] hover:underline cursor-pointer"
                >
                  Run intelligent task search for &ldquo;{query}&rdquo; →
                </button>
                <Link
                  href={`/discover?q=${encodeURIComponent(query)}`}
                  onClick={() => setOpen(false)}
                  className="text-xs text-[var(--muted)] hover:text-[var(--text)]"
                >
                  View all in Discover
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
