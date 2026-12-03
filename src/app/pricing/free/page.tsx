import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Free AI Tools",
  description: "Explore verified Free AI tools with zero upfront cost.",
  alternates: { canonical: "/pricing/free" },
};

export const dynamic = "force-dynamic";

export default async function PricingFreePage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ pricing: "Free", sort: "popular", limit: 18 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Free AI Tools"
        subtitle="AI software offering genuine free access without required paid subscriptions."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ defaultPricing: "Free", defaultSort: "popular" }}
      />
    </Suspense>
  );
}
