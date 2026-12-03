import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { getTaskBySlug, listTasks } from "@/lib/db/catalog-repo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { task } = await getTaskBySlug(slug);
  if (!task) return { title: "Task Not Found" };
  return {
    title: `Best AI Tools to ${task.name}`,
    description: task.description,
    alternates: { canonical: `/tasks/${task.slug}` },
  };
}

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ task, tools }, allTasks] = await Promise.all([
    getTaskBySlug(slug),
    listTasks(),
  ]);

  if (!task) notFound();

  const relatedTasks = allTasks
    .filter((t) => t.id !== task.id)
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted)] mb-3">
          <Link href="/" className="hover:text-[var(--text)]">
            Home
          </Link>{" "}
          /{" "}
          <Link href="/tasks" className="hover:text-[var(--text)]">
            Tasks
          </Link>{" "}
          / <span className="text-[var(--text)]">{task.name}</span>
        </nav>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {task.category_name && (
              <Link href={`/categories/${task.category_slug}`}>
                <Badge variant="primary">{task.category_name}</Badge>
              </Link>
            )}
            <Badge variant="accent" className="font-mono">
              {tools.length} matched tools
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)]">
            {task.name}
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)] max-w-3xl">
            {task.description}
          </p>
        </div>
      </div>

      {tools.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-sm text-[var(--muted)]">
            No tools mapped to this task yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}

      <section className="pt-6 border-t border-[var(--border)] space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text)]">
          Other Popular AI Tasks
        </h2>
        <div className="flex flex-wrap gap-2">
          {relatedTasks.map((rt) => (
            <Link key={rt.id} href={`/tasks/${rt.slug}`}>
              <Badge
                variant="default"
                className="px-3 py-1.5 hover:border-[#7657FF]"
              >
                {rt.name}
              </Badge>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
