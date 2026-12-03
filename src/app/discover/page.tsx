import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";
import type { ToolQueryOptions } from "@/types/database";

export const metadata: Metadata = {
  title: "All AI Tools Directory",
  description:
    "Browse, filter, and sort verified AI tools across 91 categories by pricing model, platform, API availability, and alphabetical index.",
  alternates: { canonical: "/discover" },
};

export const dynamic = "force-dynamic";

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const pricing = typeof sp.pricing === "string" ? sp.pricing : undefined;
  const platform = typeof sp.platform === "string" ? sp.platform : undefined;
  const letter = typeof sp.letter === "string" ? sp.letter : undefined;
  const sort = (typeof sp.sort === "string"
    ? sp.sort
    : "newest") as ToolQueryOptions["sort"];
  const freeOnly = sp.free === "true";
  const featured = sp.featured === "true";
  const editorsChoice = sp.editorsChoice === "true";
  const openSourceOnly = sp.openSource === "true";
  const verifiedOnly = sp.verified === "true";
  const hasApiOnly = sp.hasApi === "true";

  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({
      search: q,
      category,
      pricing,
      platform,
      letter,
      sort,
      freeOnly,
      featured,
      editorsChoice,
      openSourceOnly,
      verifiedOnly,
      hasApiOnly,
      limit: 18,
    }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="All AI Tools Directory"
        subtitle={`Explore verified AI tools across ${categories.length} categories with real-time pricing, platform, API, and A–Z filtering.`}
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
      />
    </Suspense>
  );
}
