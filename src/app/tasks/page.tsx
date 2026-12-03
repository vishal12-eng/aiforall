import type { Metadata } from "next";
import { Suspense } from "react";
import { TaskExplorer } from "@/components/tasks/task-explorer";
import { discoverToolsByTask } from "@/lib/ai/semantic-search";
import { listTasks } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Discover AI Tools by Task",
  description:
    "Describe what you want to do with AI and discover purpose-built tools ranked by task relevance.",
  alternates: { canonical: "/tasks" },
};

export const dynamic = "force-dynamic";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const [tasks, discovery] = await Promise.all([
    listTasks(),
    q
      ? discoverToolsByTask(q)
      : Promise.resolve({ mode: "database" as const, matchedTasks: [], tools: [] }),
  ]);

  return (
    <Suspense>
      <TaskExplorer
        initialTasks={tasks}
        initialQuery={q}
        initialMatchedTools={discovery.tools}
        initialMatchedTasks={discovery.matchedTasks}
        initialMode={discovery.mode}
      />
    </Suspense>
  );
}
