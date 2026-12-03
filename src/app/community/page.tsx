import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { listGuides } from "@/lib/db/catalog-repo";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "AI News, Guides & Community",
  description:
    "Tutorials, evaluation guides, and AI workflow playbooks from the AiFORALL community.",
  alternates: { canonical: "/community" },
};

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const guides = await listGuides();

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] flex items-center gap-2">
            <Newspaper className="h-6 w-6 text-[#7657FF]" />
            AI News & Guides
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Educational playbooks, stack comparisons, and safe AI adoption
            guides.
          </p>
        </div>
        <Link
          href="/requests"
          className="text-sm font-medium text-[#24C8B5] hover:underline"
        >
          Visit AI Requests Board →
        </Link>
      </div>

      <div className="space-y-6">
        {guides.map((guide) => (
          <article
            key={guide.id}
            id={guide.slug}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
              <Badge variant="primary">{guide.category}</Badge>
              <span>{guide.reading_time}</span>
              <span>·</span>
              <span>{guide.author_name}</span>
              <span>·</span>
              <span>{formatDate(guide.published_at)}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--text)]">
              {guide.title}
            </h2>
            <p className="text-sm font-medium text-[var(--text)]/90">
              {guide.excerpt}
            </p>
            <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
              {guide.content}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
