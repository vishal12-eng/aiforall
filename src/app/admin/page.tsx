import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import { getCurrentUser } from "@/lib/auth/session";
import {
  adminGetAnalyticsSummary,
  adminListAds,
  adminListAuditLogs,
  adminListNewsletter,
  adminListReports,
  adminListReviews,
  adminListSubmissions,
  adminListUsers,
  getAdminOverview,
  getSiteSettings,
} from "@/lib/db/admin-repo";
import { listCategories, listDailyUpdates, listTools } from "@/lib/db/catalog-repo";
import { listImportLogs } from "@/lib/import/tool-importer";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export async function renderAdminPage(
  initialTab: "overview" | "tools" | "logos" = "overview"
) {
  const user = await getCurrentUser();
  if (!user) {
    const nextPath =
      initialTab === "tools"
        ? "/admin/tools"
        : initialTab === "logos"
          ? "/admin/logos"
          : "/admin";
    redirect(`/login?next=${nextPath}`);
  }
  if (user.role !== "admin") {
    redirect("/");
  }

  const [
    overview,
    toolsRes,
    categories,
    submissions,
    users,
    reviews,
    reports,
    newsletter,
    ads,
    analytics,
    settings,
    auditLogs,
    importLogs,
    dailyUpdates,
  ] = await Promise.all([
    getAdminOverview(),
    listTools({ status: "all", includeInactive: true, limit: 50 }),
    listCategories(),
    adminListSubmissions(),
    adminListUsers(),
    adminListReviews(),
    adminListReports(),
    adminListNewsletter(),
    adminListAds(),
    adminGetAnalyticsSummary(),
    getSiteSettings(),
    adminListAuditLogs(),
    listImportLogs(),
    listDailyUpdates(12),
  ]);

  return (
    <AdminDashboardClient
      initialTab={initialTab}
      initialOverview={overview}
      initialTools={toolsRes.tools}
      initialToolsTotal={toolsRes.total}
      initialToolsTotalPages={toolsRes.totalPages}
      initialCategories={categories}
      initialSubmissions={submissions}
      initialUsers={users}
      initialReviews={reviews}
      initialReports={reports}
      initialNewsletter={newsletter}
      initialAds={ads}
      initialAnalytics={analytics}
      initialSettings={settings}
      initialAuditLogs={auditLogs}
      initialImportLogs={importLogs}
      initialDailyUpdates={dailyUpdates}
    />
  );
}

export default async function AdminPage() {
  return renderAdminPage("overview");
}
