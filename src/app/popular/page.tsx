import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Popular AI Tools",
  description: "Explore the most popular AI tools ranked by community engagement and clicks.",
  alternates: { canonical: "/popular" },
};

export const dynamic = "force-dynamic";

export default async function PopularPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ sort: "popular", limit: 18 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Most Popular AI Tools"
        subtitle="Ranked across the full database by genuine user engagement, clicks, and bookmarks."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ defaultSort: "popular" }}
      />
    </Suspense>
  );
}
