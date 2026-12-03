import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminOverview, adminListAuditLogs } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const [overview, auditLogs] = await Promise.all([
      getAdminOverview(),
      adminListAuditLogs(),
    ]);
    return NextResponse.json({ overview, auditLogs });
  } catch (error) {
    return handleApiError(error);
  }
}
