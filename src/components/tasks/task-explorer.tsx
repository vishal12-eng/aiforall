"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles, Wand2 } from "lucide-react";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TaskItem, Tool } from "@/types/database";

const EXAMPLE_PROMPTS = [
  "I want to create professional YouTube thumbnails.",
  "I want to generate realistic videos.",
  "I want to build a website without coding.",
  "I want to automate my business.",
  "I want to create presentations.",
  "I want to learn programming.",
];

export function TaskExplorer({
  initialTasks,
  initialQuery,
  initialMatchedTools,
  initialMatchedTasks,
  initialMode,
}: {
  initialTasks: TaskItem[];
  initialQuery: string;
  initialMatchedTools: Tool[];
  initialMatchedTasks: TaskItem[];
  initialMode: "database" | "ai";
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [matchedTools, setMatchedTools] = useState<Tool[]>(initialMatchedTools);
  const [matchedTasks, setMatchedTasks] = useState<TaskItem[]>(
    initialMatchedTasks
  );
  const [matchMode, setMatchMode] = useState<"database" | "ai">(initialMode);

  const runDiscovery = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setActiveQuery("");
      setMatchedTools([]);
      setMatchedTasks([]);
      router.replace("/tasks", { scroll: false });
      return;
    }
    setLoading(true);
    setActiveQuery(trimmed);
    try {
      const res = await fetch(`/api/tasks?q=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        const data = await res.json();
        setMatchedTools(data.tools ?? []);
        setMatchedTasks(data.matchedTasks ?? []);
        setMatchMode(data.mode ?? "database");
      }
    } finally {
      setLoading(false);
    }
    window.history.replaceState(null, "", `/tasks?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 space-y-6">
        <div className="max-w-2xl space-y-2">
          <Badge variant="accent">Task-Based Intelligence</Badge>
          <h1 className="text-2xl sm:text-4xl font-bold text-[var(--text)]">
            Discover AI Tools by What You Need to Do
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)]">
            Describe your goal or bottleneck in plain English. AiFORALL maps
            your task directly to verified tools in our database.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runDiscovery(query);
          }}
          className="flex flex-col sm:flex-row gap-3 max-w-3xl"
        >
          <Input
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., I want to create professional YouTube thumbnails..."
            aria-label="Describe your AI task"
            className="h-12 text-base"
          />
          <Button type="submit" size="lg" disabled={loading} className="h-12">
            <Wand2 className="h-4 w-4" />
            {loading ? "Matching..." : "Match AI Tools"}
          </Button>
        </form>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--muted)]">
            Try an example task:
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuery(example);
                  runDiscovery(example);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] hover:border-[#24C8B5] transition-colors cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Task Matching Results */}
      {activeQuery.trim() && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--text)]">
                Recommended Tools for &ldquo;{activeQuery}&rdquo;
              </h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Ranked using{" "}
                {matchMode === "ai"
                  ? "server-side AI semantic ranking + database catalog"
                  : "database task-relevance & keyword matching"}
              </p>
            </div>
            <Badge variant="primary" className="font-mono">
              {matchedTools.length} matches
            </Badge>
          </div>

          {matchedTasks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--muted)]">Related tasks:</span>
              {matchedTasks.map((t) => (
                <Link key={t.id} href={`/tasks/${t.slug}`}>
                  <Badge variant="accent" className="hover:opacity-80">
                    {t.name}
                  </Badge>
                </Link>
              ))}
            </div>
          )}

          {matchedTools.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-2">
              <p className="font-medium text-[var(--text)]">
                No direct matches found for that phrasing yet.
              </p>
              <p className="text-sm text-[var(--muted)]">
                Try broader keywords or post a request on{" "}
                <Link href="/requests" className="text-[#7657FF] hover:underline">
                  AI Requests
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {matchedTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Curated Task Directory */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#24C8B5]" />
          <h2 className="text-xl font-bold text-[var(--text)]">
            Browse All AI Tasks ({initialTasks.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {initialTasks.map((task) => (
            <Link
              key={task.id}
              href={`/tasks/${task.slug}`}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[#24C8B5]/60 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  {task.category_name && (
                    <Badge variant="default">{task.category_name}</Badge>
                  )}
                  {task.is_popular && <Badge variant="accent">Popular</Badge>}
                </div>
                <h3 className="text-base font-semibold text-[var(--text)] group-hover:text-[#24C8B5] transition-colors">
                  {task.name}
                </h3>
                <p className="text-sm text-[var(--muted)] mt-1.5">
                  {task.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--border)]/60 flex items-center justify-between text-xs font-mono text-[var(--muted)]">
                <span>{task.tool_count ?? 0} tools</span>
                <span className="inline-flex items-center gap-1 text-[#24C8B5]">
                  Open task <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
