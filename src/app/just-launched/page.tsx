import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Just Launched AI Tools",
  description: "Discover newly published and recently verified AI tools.",
  alternates: { canonical: "/just-launched" },
};

export const dynamic = "force-dynamic";

export default async function JustLaunchedPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ sort: "newest", limit: 12 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Just Launched"
        subtitle="Newly published and recently approved AI tools ordered by launch date."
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
