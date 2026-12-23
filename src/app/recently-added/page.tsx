import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { DailyUpdatesBanner } from "@/components/tools/daily-updates-banner";
import { getLaunchDigest, listCategories, listTools } from "@/lib/db/catalog-repo";
import type { LaunchWindow } from "@/types/database";

export const metadata: Metadata = {
  title: "Recently Added AI Tools",
  description: "Explore the newest AI tools launching daily and weekly on AiFORALL.",
  alternates: { canonical: "/recently-added" },
};

export const dynamic = "force-dynamic";

export default async function RecentlyAddedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawWindow = typeof sp.window === "string" ? sp.window : "all";
  const launchWindow: LaunchWindow =
    rawWindow === "daily" || rawWindow === "weekly" || rawWindow === "monthly"
      ? rawWindow
      : "all";

  const [categories, initial, digest] = await Promise.all([
    listCategories(),
    listTools({ sort: "newest", launchWindow, limit: 12 }),
    getLaunchDigest(),
  ]);

  return (
    <div className="space-y-2">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6">
        <DailyUpdatesBanner
          digest={digest}
          activeWindow={launchWindow}
          basePath="/recently-added"
        />
      </div>
      <Suspense>
        <DiscoverExplorer
          title="Recently Added AI Tools"
          subtitle="Newly published and recently verified AI tools updated daily and weekly."
          categories={categories}
          initialTools={initial.tools}
          initialTotal={initial.total}
          initialPage={initial.page}
          initialTotalPages={initial.totalPages}
          presetFlags={{ defaultSort: "newest" }}
        />
      </Suspense>
    </div>
  );
}
