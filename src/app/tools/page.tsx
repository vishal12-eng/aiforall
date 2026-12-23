import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { listCategories, listTools } from "@/lib/db/catalog-repo";
import type { LaunchWindow, ToolQueryOptions } from "@/types/database";

export const metadata: Metadata = {
  title: "Explore 2,000+ AI Tools",
  description:
    "Discover the best AI tools for work, creativity, business and everyday life across 91 categories.",
  alternates: { canonical: "/tools" },
};

export const dynamic = "force-dynamic";

export default async function ToolsDirectoryPage({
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
  const rawWindow = typeof sp.window === "string" ? sp.window : "all";
  const launchWindow: LaunchWindow =
    rawWindow === "daily" || rawWindow === "weekly" || rawWindow === "monthly"
      ? rawWindow
      : "all";
  const page = Math.max(1, Number(sp.page || 1));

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
      launchWindow,
      page,
      limit: 24,
    }),
  ]);

  return (
    <Suspense>
      <DiscoverExplorer
        title="Explore 2,000+ AI Tools"
        subtitle="Discover the best AI tools for work, creativity, business and everyday life."
        categories={categories}
        initialTools={initial.tools}
        initialTotal={initial.total}
        initialPage={initial.page}
        initialTotalPages={initial.totalPages}
        pageSize={24}
        desktopColumns={4}
      />
    </Suspense>
  );
}
