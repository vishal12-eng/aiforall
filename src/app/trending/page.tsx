import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Trending AI Tools",
  description: "Explore the fastest-growing and trending AI platforms on AiFORALL.",
  alternates: { canonical: "/trending" },
};

export const dynamic = "force-dynamic";

export default async function TrendingPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ trending: true, sort: "popular", limit: 12 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Trending AI Tools"
        subtitle="Tools gaining momentum through genuine community clicks, views, and bookmarks."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ trending: true, defaultSort: "popular" }}
      />
    </Suspense>
  );
}
