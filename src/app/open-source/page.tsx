import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Open Source AI Tools",
  description: "Discover open-source AI models, frameworks, developer tools, and self-hosted platforms.",
  alternates: { canonical: "/open-source" },
};

export const dynamic = "force-dynamic";

export default async function OpenSourcePage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ openSourceOnly: true, sort: "popular", limit: 18 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Open Source AI Tools"
        subtitle="Open-weight models, self-hostable automation platforms, agent frameworks, and developer tools."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ openSource: true, defaultSort: "popular" }}
      />
    </Suspense>
  );
}
