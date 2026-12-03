import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Recently Added AI Tools",
  description: "Explore the newest AI tools recently added to AiFORALL.",
  alternates: { canonical: "/recently-added" },
};

export const dynamic = "force-dynamic";

export default async function RecentlyAddedPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ sort: "newest", limit: 12 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Recently Added AI Tools"
        subtitle="Newly published and recently verified AI tools ordered by release date."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ defaultSort: "newest" }}
      />
    </Suspense>
  );
}
