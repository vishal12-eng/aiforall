import type { Metadata } from "next";
import { renderAdminPage } from "@/app/admin/page";

export const metadata: Metadata = {
  title: "Admin Logo Management | AiFORALL",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLogosPage() {
  return renderAdminPage("logos");
}
