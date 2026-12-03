import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Free & Open Source AI Tools",
  description: "Verified Free and Open Source AI tools with no upfront cost.",
  alternates: { canonical: "/free-tools" },
};

export const dynamic = "force-dynamic";

export default async function FreeToolsPage() {
  const [categories, initial] = await Promise.all([
    listCategories(),
    listTools({ freeOnly: true, sort: "newest", limit: 12 }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Free & Open Source AI Tools"
        subtitle="Verified AI tools with genuinely free access or open-source licenses."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        presetFlags={{ free: true }}
      />
    </Suspense>
  );
}
