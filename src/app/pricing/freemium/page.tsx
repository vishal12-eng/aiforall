import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Freemium AI Tools",
  description: "Discover AI tools with free starter tiers and optional paid upgrades.",
  alternates: { canonical: "/pricing/freemium" },
};

export const dynamic = "force-dynamic";

export default async function PricingFreemiumPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ pricing: "Freemium", sort: "popular", limit: 18 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Freemium AI Tools"
        subtitle="Try core AI features for free and scale up with paid plans when needed."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ defaultPricing: "Freemium", defaultSort: "popular" }}
      />
    </Suspense>
  );
}
