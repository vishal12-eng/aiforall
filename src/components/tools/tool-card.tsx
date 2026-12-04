"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Flame,
  GitCompare,
  Star,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { ToolLogo } from "@/components/tools/tool-logo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Tool } from "@/types/database";

const PRICING_BADGE: Record<
  Tool["pricing_model"],
  "accent" | "primary" | "default" | "warning" | "success" | "muted"
> = {
  Free: "accent",
  "Open Source": "success",
  Freemium: "primary",
  "Free Trial": "warning",
  Paid: "default",
  Unknown: "muted",
};

export function ToolCard({
  tool,
  view = "grid",
}: {
  tool: Tool;
  view?: "grid" | "list";
}) {
  const { favoriteIds, toggleFavorite, compareSlugs, toggleCompare } = useApp();
  const isSaved = favoriteIds.has(tool.id);
  const isCompared = compareSlugs.includes(tool.slug);

  const trackOutbound = () => {
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool_id: tool.id, event_type: "outbound_click" }),
    }).catch(() => {});
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "group relative flex h-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--text)]/45 hover:bg-[var(--surface-secondary)]/65 hover:shadow-[0_14px_32px_-14px_rgba(0,0,0,0.12)]",
        view === "list"
          ? "flex-col sm:flex-row sm:items-center justify-between gap-4 p-4"
          : "flex-col justify-between p-5"
      )}
    >
      <div
        className={cn(
          "flex gap-3.5 min-w-0",
          view === "list" ? "flex-1 items-start" : "flex-col"
        )}
      >
        {/* Top Row: Logo + Name + Verified + Quick Actions */}
        <div className="flex items-start justify-between gap-2.5 w-full">
          <div className="flex items-start gap-3 min-w-0">
            <Link href={`/tools/${tool.slug}`} className="shrink-0">
              <ToolLogo
                name={tool.name}
                logoUrl={tool.logo_url}
                logoStatus={tool.logo_status}
                altText={tool.logo_alt_text}
                size="md"
              />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Link
                  href={`/tools/${tool.slug}`}
                  className="font-semibold text-[var(--text)] hover:text-[var(--muted)] transition-colors truncate text-base leading-snug"
                >
                  {tool.name}
                </Link>
                {tool.is_verified && (
                  <span title="Verified on AiFORALL" className="shrink-0">
                    <CheckCircle2 className="h-4 w-4 text-[#17c964]" />
                  </span>
                )}
              </div>
              {tool.category_name && (
                <Link
                  href={`/categories/${tool.category_slug}`}
                  className="inline-block text-xs text-[var(--muted)] hover:text-[var(--text)] transition-colors truncate max-w-full mt-0.5"
                >
                  {tool.category_name}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleCompare(tool.slug)}
              aria-label={
                isCompared
                  ? `Remove ${tool.name} from compare`
                  : `Compare ${tool.name}`
              }
              title="Compare tool"
              className={cn(
                "rounded-lg p-1.5 border transition-colors cursor-pointer",
                isCompared
                  ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                  : "border-[var(--border)]/60 bg-[var(--bg)]/40 text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--border)]"
              )}
            >
              <GitCompare className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleFavorite(tool.id)}
              aria-label={isSaved ? `Unsave ${tool.name}` : `Save ${tool.name}`}
              title={isSaved ? "Saved" : "Favorite tool"}
              className={cn(
                "rounded-lg p-1.5 border transition-colors cursor-pointer",
                isSaved
                  ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                  : "border-[var(--border)]/60 bg-[var(--bg)]/40 text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--border)]"
              )}
            >
              <Bookmark
                className={cn("h-3.5 w-3.5", isSaved && "fill-current")}
              />
            </button>
          </div>
        </div>

        {/* Description */}
        <p
          className={cn(
            "text-sm text-[var(--muted)] leading-relaxed",
            view === "grid" ? "line-clamp-2 min-h-[2.625rem]" : "line-clamp-2"
          )}
        >
          {tool.short_description}
        </p>

        {/* Badges Row */}
        {view === "grid" && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant={PRICING_BADGE[tool.pricing_model]}>
              {tool.pricing_model}
            </Badge>
            {tool.verification_status === "pending" && !tool.is_verified && (
              <Badge variant="muted">Pending</Badge>
            )}
            {tool.is_trending && (
              <Badge variant="warning">
                <Flame className="h-3 w-3" />
                Trending
              </Badge>
            )}
            {tool.is_sponsored && <Badge variant="warning">Sponsored</Badge>}
            {!tool.is_sponsored && tool.is_featured && (
              <Badge variant="primary">Featured</Badge>
            )}
            {tool.has_api && <Badge variant="muted">API</Badge>}
            {tool.average_rating !== null &&
              tool.average_rating !== undefined &&
              (tool.review_count ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)] ml-auto font-medium">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {tool.average_rating}
                </span>
              )}
          </div>
        )}
      </div>

      {/* Aligned Footer Action Bar */}
      <div
        className={cn(
          "flex items-center justify-between gap-2",
          view === "grid"
            ? "mt-4 pt-3.5 border-t border-[var(--border)]/70"
            : "sm:w-auto sm:shrink-0 sm:pl-4 flex-wrap"
        )}
      >
        {view === "list" && (
          <div className="flex items-center gap-1.5 mr-2">
            <Badge variant={PRICING_BADGE[tool.pricing_model]}>
              {tool.pricing_model}
            </Badge>
            {tool.is_trending && <Badge variant="warning">Trending</Badge>}
          </div>
        )}

        <Link
          href={`/tools/${tool.slug}`}
          className="inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[var(--text)]/45 hover:bg-[var(--surface-secondary)] transition-colors flex-1 text-center whitespace-nowrap"
        >
          Details
        </Link>
        <a
          href={tool.website_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={trackOutbound}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--button-bg)] border border-transparent px-3 py-1.5 text-xs font-medium text-[var(--button-text)] hover:opacity-85 transition-all flex-1 text-center whitespace-nowrap"
        >
          <span>Visit Website</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </div>
    </motion.article>
  );
}
