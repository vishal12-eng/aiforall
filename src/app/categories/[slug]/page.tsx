import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import {
  getCategoryBySlug,
  listCategories,
  listTools,
} from "@/lib/db/catalog-repo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) return { title: "Category Not Found" };
  return {
    title: cat.seo_title || `${cat.name} AI Tools`,
    description: cat.seo_description || cat.description,
    alternates: { canonical: `/categories/${cat.slug}` },
  };
}

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [category, categories, initial] = await Promise.all([
    getCategoryBySlug(slug),
    listCategories(),
    listTools({ category: slug, limit: 12 }),
  ]);

  if (!category) notFound();

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6">
        <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted)]">
          <Link href="/" className="hover:text-[var(--text)]">
            Home
          </Link>{" "}
          /{" "}
          <Link href="/categories" className="hover:text-[var(--text)]">
            Categories
          </Link>{" "}
          / <span className="text-[var(--text)]">{category.name}</span>
        </nav>
      </div>
      <Suspense>
        <DiscoverExplorer
          title={category.name}
          subtitle={category.description}
          categories={categories}
          initialTools={initial.tools}
          initialTotal={initial.total}
          initialPage={initial.page}
          initialTotalPages={initial.totalPages}
          lockedCategorySlug={category.slug}
        />
      </Suspense>
    </div>
  );
}
