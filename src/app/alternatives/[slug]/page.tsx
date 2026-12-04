import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ToolLogo } from "@/components/tools/tool-logo";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getToolBySlug, listTools } from "@/lib/db/catalog-repo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { tool } = await getToolBySlug(slug);
  if (!tool) return { title: "Tool Not Found" };
  return {
    title: `Best ${tool.name} Alternatives`,
    description: `Compare verified alternatives and similar AI tools to ${tool.name} in ${tool.category_name}.`,
    alternates: { canonical: `/alternatives/${tool.slug}` },
  };
}

export default async function AlternativesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { tool, alternatives, relatedTools } = await getToolBySlug(slug);
  if (!tool) notFound();

  const merged = [...alternatives, ...relatedTools].filter(
    (t, i, arr) => t.id !== tool.id && arr.findIndex((x) => x.id === t.id) === i
  );
  const finalAlts =
    merged.length > 0
      ? merged
      : (await listTools({ sort: "popular", limit: 6 })).tools.filter(
          (t) => t.id !== tool.id
        );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted)]">
        <Link href="/" className="hover:text-[var(--text)]">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/tools" className="hover:text-[var(--text)]">
          All Tools
        </Link>{" "}
        /{" "}
        <Link href={`/tools/${tool.slug}`} className="hover:text-[var(--text)]">
          {tool.name}
        </Link>{" "}
        / <span className="text-[var(--text)]">Alternatives</span>
      </nav>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ToolLogo
            name={tool.name}
            logoUrl={tool.logo_url}
            logoStatus={tool.logo_status}
            altText={tool.logo_alt_text}
            size="md"
          />
          <div>
            <Badge variant="accent">Alternatives</Badge>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] mt-1">
              Top Alternatives to {tool.name}
            </h1>
            <p className="text-sm text-[var(--muted)] mt-0.5">
              Compare pricing, platforms, and features across{" "}
              {tool.category_name} and related categories.
            </p>
          </div>
        </div>
        <Link href={`/tools/${tool.slug}`}>
          <Button variant="outline" size="sm">
            Back to {tool.name}
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {finalAlts.map((alt) => (
          <ToolCard key={alt.id} tool={alt} />
        ))}
      </div>
    </div>
  );
}
