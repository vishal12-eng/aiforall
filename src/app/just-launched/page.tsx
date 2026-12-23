import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverExplorer } from "@/components/discover/discover-explorer";
import { DailyUpdatesBanner } from "@/components/tools/daily-updates-banner";
import { getLaunchDigest, listCategories, listTools } from "@/lib/db/catalog-repo";
import type { LaunchWindow } from "@/types/database";

export const metadata: Metadata = {
  title: "Just Launched AI Tools",
  description: "Discover newly published daily and weekly AI tool launches on AiFORALL.",
  alternates: { canonical: "/just-launched" },
};

export const dynamic = "force-dynamic";

export default async function JustLaunchedPage({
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
          basePath="/just-launched"
        />
      </div>
      <Suspense>
        <DiscoverExplorer
          title="Just Launched"
          subtitle="Newly published daily and weekly AI tools ordered by launch date."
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
