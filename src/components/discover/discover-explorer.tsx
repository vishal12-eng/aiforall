"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Category, LaunchWindow, Tool } from "@/types/database";

const PRICING_OPTIONS = [
  "Free",
  "Freemium",
  "Free Trial",
  "Paid",
  "Open Source",
  "Unknown",
];

const PLATFORM_OPTIONS = [
  "Web",
  "Windows",
  "Mac",
  "Linux",
  "Android",
  "iOS",
  "Chrome Extension",
  "API",
  "VS Code",
  "CLI",
  "Self Hosted",
];

const SORT_OPTIONS = [
  { value: "newest", label: "Recently Added" },
  { value: "popular", label: "Most Popular" },
  { value: "alphabetical", label: "Alphabetical A-Z" },
  { value: "alphabetical_desc", label: "Alphabetical Z-A" },
  { value: "trending", label: "Trending" },
  { value: "most_saved", label: "Most Saved" },
  { value: "highest_rated", label: "Highest Rated" },
];

const LETTERS = ["All", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""), "#"];

export function DiscoverExplorer({
  title,
  subtitle,
  categories,
  initialTools,
  initialTotal,
  initialPage,
  initialTotalPages,
  lockedCategorySlug,
  pageSize = 24,
  desktopColumns = 3,
  presetFlags = {},
}: {
  title: string;
  subtitle: string;
  categories: Category[];
  initialTools: Tool[];
  initialTotal: number;
  initialPage: number;
  initialTotalPages: number;
  lockedCategorySlug?: string;
  pageSize?: number;
  desktopColumns?: 3 | 4;
  presetFlags?: {
    trending?: boolean;
    free?: boolean;
    openSource?: boolean;
    featured?: boolean;
    editorsChoice?: boolean;
    defaultPricing?: string;
    defaultSort?: string;
  };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tools, setTools] = useState<Tool[]>(initialTools);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [infiniteMode, setInfiniteMode] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const sentinelRef = useRef<HTMLDivElement>(null);

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [letter, setLetter] = useState(searchParams.get("letter") || "All");
  const [selectedCats, setSelectedCats] = useState<string[]>(() => {
    if (lockedCategorySlug) return [lockedCategorySlug];
    return (searchParams.get("category") || "").split(",").filter(Boolean);
  });
  const [selectedPricing, setSelectedPricing] = useState<string[]>(() => {
    const fromUrl = (searchParams.get("pricing") || "").split(",").filter(Boolean);
    if (fromUrl.length > 0) return fromUrl;
    return presetFlags.defaultPricing ? [presetFlags.defaultPricing] : [];
  });
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(() =>
    (searchParams.get("platform") || "").split(",").filter(Boolean)
  );
  const [verifiedOnly, setVerifiedOnly] = useState(
    searchParams.get("verified") === "true"
  );
  const [hasApiOnly, setHasApiOnly] = useState(
    searchParams.get("hasApi") === "true"
  );
  const [openSourceOnly, setOpenSourceOnly] = useState(
    Boolean(presetFlags.openSource || searchParams.get("openSource") === "true")
  );
  const [trendingOnly, setTrendingOnly] = useState(
    Boolean(presetFlags.trending || searchParams.get("trending") === "true")
  );
  const [sort, setSort] = useState(
    searchParams.get("sort") || presetFlags.defaultSort || "newest"
  );
  const [launchWindow, setLaunchWindow] = useState<LaunchWindow>(() => {
    const w = searchParams.get("window");
    return w === "daily" || w === "weekly" || w === "monthly" ? w : "all";
  });

  const buildApiParams = (targetPage: number) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (letter && letter !== "All") params.set("letter", letter);
    if (lockedCategorySlug) {
      params.set("category", lockedCategorySlug);
    } else if (selectedCats.length > 0) {
      params.set("category", selectedCats.join(","));
    }
    if (selectedPricing.length > 0) {
      params.set("pricing", selectedPricing.join(","));
    }
    if (selectedPlatforms.length > 0) {
      params.set("platform", selectedPlatforms.join(","));
    }
    if (verifiedOnly) params.set("verified", "true");
    if (hasApiOnly) params.set("hasApi", "true");
    if (openSourceOnly || presetFlags.openSource) params.set("openSource", "true");
    if (trendingOnly || presetFlags.trending) params.set("trending", "true");
    if (presetFlags.free || searchParams.get("free") === "true") {
      params.set("free", "true");
    }
    if (presetFlags.featured || searchParams.get("featured") === "true") {
      params.set("featured", "true");
    }
    if (
      presetFlags.editorsChoice ||
      searchParams.get("editorsChoice") === "true"
    ) {
      params.set("editorsChoice", "true");
    }
    if (sort) params.set("sort", sort);
    if (launchWindow && launchWindow !== "all") params.set("window", launchWindow);
    params.set("page", String(targetPage));
    params.set("limit", String(pageSize));
    return params;
  };

  const fetchFiltered = async (
    nextPage = 1,
    syncUrl = true,
    append = false
  ) => {
    if (append) setLoadingMore(true);
    else setLoading(true);

    const params = buildApiParams(nextPage);

    if (syncUrl && !append) {
      const urlParams = new URLSearchParams(params);
      urlParams.delete("limit");
      if (lockedCategorySlug) urlParams.delete("category");
      if (presetFlags.defaultPricing && selectedPricing.join(",") === presetFlags.defaultPricing) {
        urlParams.delete("pricing");
      }
      if (presetFlags.trending) urlParams.delete("trending");
      if (presetFlags.openSource) urlParams.delete("openSource");
      const qs = urlParams.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }

    try {
      const res = await fetch(`/api/tools?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setTools((prev) =>
          append ? [...prev, ...(data.tools ?? [])] : (data.tools ?? [])
        );
        setTotal(data.total ?? 0);
        setPage(data.page ?? 1);
        setTotalPages(data.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchFiltered(1, true, false);
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    q,
    letter,
    selectedCats,
    selectedPricing,
    selectedPlatforms,
    verifiedOnly,
    hasApiOnly,
    openSourceOnly,
    trendingOnly,
    sort,
    launchWindow,
  ]);

  useEffect(() => {
    if (!infiniteMode || !sentinelRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (
          entries[0]?.isIntersecting &&
          !loading &&
          !loadingMore &&
          page < totalPages
        ) {
          fetchFiltered(page + 1, false, true);
        }
      },
      { rootMargin: "200px" }
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [infiniteMode, loading, loadingMore, page, totalPages]);

  const toggleItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string
  ) => {
    setter(
      list.includes(value) ? list.filter((i) => i !== value) : [...list, value]
    );
  };

  const clearFilters = () => {
    setQ("");
    setLetter("All");
    if (!lockedCategorySlug) setSelectedCats([]);
    setSelectedPricing(
      presetFlags.defaultPricing ? [presetFlags.defaultPricing] : []
    );
    setSelectedPlatforms([]);
    setVerifiedOnly(false);
    setHasApiOnly(false);
    setOpenSourceOnly(Boolean(presetFlags.openSource));
    setTrendingOnly(Boolean(presetFlags.trending));
    setSort(presetFlags.defaultSort || "newest");
    setLaunchWindow("all");
  };

  const hasActiveFilters =
    Boolean(q.trim()) ||
    letter !== "All" ||
    launchWindow !== "all" ||
    (!lockedCategorySlug && selectedCats.length > 0) ||
    selectedPricing.length > 0 ||
    selectedPlatforms.length > 0 ||
    verifiedOnly ||
    hasApiOnly;

  const visibleCategories = catSearch.trim()
    ? categories.filter((c) =>
        c.name.toLowerCase().includes(catSearch.trim().toLowerCase())
      )
    : categories;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary" className="font-mono">
            {total} tools in directory
          </Badge>
          <button
            type="button"
            onClick={() => setInfiniteMode((m) => !m)}
            className={cn(
              "rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
              infiniteMode
                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
            )}
          >
            {infiniteMode ? "Infinite Scroll: On" : "Infinite Scroll: Off"}
          </button>
          <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              className={cn(
                "rounded-md p-1.5 cursor-pointer transition-colors",
                view === "grid"
                  ? "bg-[var(--text)] text-[var(--bg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label="List view"
              className={cn(
                "rounded-md p-1.5 cursor-pointer transition-colors",
                view === "list"
                  ? "bg-[var(--text)] text-[var(--bg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Alphabetical A-Z Jump Bar */}
      <div
        aria-label="Alphabetical index"
        className="flex items-center gap-1 overflow-x-auto sm:flex-wrap pb-1"
      >
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLetter(l)}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-mono font-medium shrink-0 cursor-pointer transition-colors border",
              letter === l
                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {/* Search & Controls Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by tool name, company, category, use case, or keyword..."
            aria-label="Search tools"
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort tools"
            className="w-48"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
          <Button
            type="button"
            variant="outline"
            onClick={() => setFiltersOpen((o) => !o)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>
          {hasActiveFilters && (
            <Button type="button" variant="ghost" onClick={clearFilters}>
              <RotateCcw className="h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside
          className={cn(
            "lg:col-span-3 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5",
            filtersOpen ? "block" : "hidden lg:block"
          )}
        >
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2.5">
              Launch Updates
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { value: "all", label: "All Time" },
                  { value: "daily", label: "Daily" },
                  { value: "weekly", label: "Weekly" },
                  { value: "monthly", label: "30 Days" },
                ] as const
              ).map((opt) => {
                const active = launchWindow === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setLaunchWindow(opt.value)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2.5">
              Pricing Model
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {PRICING_OPTIONS.map((pricing) => {
                const active = selectedPricing.includes(pricing);
                return (
                  <button
                    key={pricing}
                    type="button"
                    onClick={() =>
                      toggleItem(selectedPricing, setSelectedPricing, pricing)
                    }
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                    )}
                  >
                    {pricing}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2.5">
              Platform
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_OPTIONS.map((platform) => {
                const active = selectedPlatforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() =>
                      toggleItem(
                        selectedPlatforms,
                        setSelectedPlatforms,
                        platform
                      )
                    }
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                    )}
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2.5">
              Attributes
            </h2>
            <div className="space-y-1.5 text-xs">
              {[
                ["Verified Tools", verifiedOnly, setVerifiedOnly],
                ["Trending", trendingOnly, setTrendingOnly],
                ["Has API", hasApiOnly, setHasApiOnly],
                ["Open Source", openSourceOnly, setOpenSourceOnly],
              ].map(([label, val, setter]) => (
                <label
                  key={String(label)}
                  className="flex items-center gap-2 cursor-pointer text-[var(--text)]"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) =>
                      (setter as React.Dispatch<React.SetStateAction<boolean>>)(
                        e.target.checked
                      )
                    }
                    className="accent-[var(--text)] rounded"
                  />
                  <span>{String(label)}</span>
                </label>
              ))}
            </div>
          </div>

          {!lockedCategorySlug && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
                Categories ({categories.length})
              </h2>
              <Input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Filter categories..."
                className="h-8 text-xs mb-2"
              />
              <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                {visibleCategories.map((cat) => {
                  const checked = selectedCats.includes(cat.slug);
                  return (
                    <label
                      key={cat.id}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-[var(--surface-secondary)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleItem(selectedCats, setSelectedCats, cat.slug)
                          }
                          className="accent-[var(--text)] rounded"
                        />
                        <span className="truncate text-[var(--text)]">
                          {cat.name}
                        </span>
                      </span>
                      <span className="font-mono text-[var(--muted)]">
                        {cat.tool_count ?? 0}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Tool Results */}
        <div className="lg:col-span-9 space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 rounded-2xl border border-[var(--border)] bg-[var(--surface)] animate-pulse"
                />
              ))}
            </div>
          ) : tools.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[var(--text)]">
                No AI tools match your current filters.
              </p>
              <p className="text-sm text-[var(--muted)]">
                Try clearing some filters or searching by natural-language task.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <Button variant="outline" onClick={clearFilters}>
                  Clear All Filters
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                view === "grid"
                  ? desktopColumns === 4
                    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                    : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                  : "flex flex-col gap-3"
              )}
            >
              {tools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} view={view} />
              ))}
            </div>
          )}

          {page < totalPages && (
            <div ref={sentinelRef} className="space-y-4">
              {infiniteMode ? (
                <div className="flex justify-center">
                  <Button
                    variant="outline"
                    disabled={loadingMore}
                    onClick={() => fetchFiltered(page + 1, false, true)}
                  >
                    {loadingMore
                      ? "Loading more tools..."
                      : `Load More Tools (${tools.length} of ${total})`}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between border-t border-[var(--border)] pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => fetchFiltered(page - 1, true, false)}
                  >
                    Previous
                  </Button>
                  <span className="text-xs font-mono text-[var(--muted)]">
                    Page {page} of {totalPages} · Showing {tools.length} of{" "}
                    {total}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => fetchFiltered(page + 1, true, false)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
