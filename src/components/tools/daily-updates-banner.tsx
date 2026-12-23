import Link from "next/link";
import { Calendar, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DailyUpdateItem, LaunchWindow } from "@/types/database";
import { cn, formatDate } from "@/lib/utils";

interface LaunchDigestProps {
  digest: {
    dailyCount: number;
    weeklyCount: number;
    monthlyCount: number;
    latestUpdate: DailyUpdateItem | null;
    updates: DailyUpdateItem[];
  };
  activeWindow?: LaunchWindow;
  basePath?: string;
  compact?: boolean;
}

export function DailyUpdatesBanner({
  digest,
  activeWindow = "all",
  basePath = "/recently-added",
  compact = false,
}: LaunchDigestProps) {
  const { dailyCount, weeklyCount, monthlyCount, latestUpdate, updates } = digest;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success" className="gap-1">
              <Sparkles className="h-3 w-3" />
              Daily Updates Active
            </Badge>
            {latestUpdate ? (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                <Clock className="h-3 w-3" />
                Last synced {formatDate(latestUpdate.created_at || latestUpdate.update_date)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                <Calendar className="h-3 w-3" />
                Scheduled daily AI launch feed
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-[var(--text)]">
            {latestUpdate
              ? latestUpdate.summary
              : "New AI tools launching daily and weekly are indexed from AiFORALL's verified daily updates."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={basePath}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeWindow === "all"
                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--text)]/50"
            )}
          >
            All Recent
          </Link>
          <Link
            href={`${basePath}?window=daily`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeWindow === "daily"
                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--text)]/50"
            )}
          >
            Launched Today ({dailyCount})
          </Link>
          <Link
            href={`${basePath}?window=weekly`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeWindow === "weekly"
                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--text)]/50"
            )}
          >
            This Week ({weeklyCount})
          </Link>
          <Link
            href={`${basePath}?window=monthly`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeWindow === "monthly"
                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--text)]/50"
            )}
          >
            Last 30 Days ({monthlyCount})
          </Link>
        </div>
      </div>

      {!compact && updates.length > 0 && (
        <div className="pt-3 border-t border-[var(--border)]/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {updates.slice(0, 3).map((upd) => (
            <div
              key={upd.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/50 px-3 py-2.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text)] truncate">
                  {upd.title}
                </span>
                <span className="inline-flex items-center gap-1 text-[#17c964] font-mono shrink-0">
                  <CheckCircle2 className="h-3 w-3" />+{upd.tools_added}
                </span>
              </div>
              <p className="text-[var(--muted)] line-clamp-2">{upd.summary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
