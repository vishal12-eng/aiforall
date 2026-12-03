import type { Metadata } from "next";
import { renderAdminPage } from "@/app/admin/page";

export const metadata: Metadata = {
  title: "Admin Tools Catalog",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminToolsPage() {
  return renderAdminPage("tools");
}
