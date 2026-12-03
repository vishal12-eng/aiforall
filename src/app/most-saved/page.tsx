import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Most Saved AI Tools",
  description: "Explore the AI tools bookmarked most frequently by AiFORALL users.",
  alternates: { canonical: "/most-saved" },
};

export const dynamic = "force-dynamic";

export default async function MostSavedPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ sort: "most_saved", limit: 12 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Most Saved AI Tools"
        subtitle="Ranked by genuine bookmark activity from registered AiFORALL members."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ defaultSort: "most_saved" }}
      />
    </Suspense>
  );
}
