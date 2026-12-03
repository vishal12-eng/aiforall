import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminListReports, adminUpdateReport } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const reports = await adminListReports();
    return NextResponse.json({ reports });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const { reportId, status } = z
      .object({
        reportId: z.string().min(1),
        status: z.enum(["open", "resolved", "dismissed"]),
      })
      .parse(await request.json());
    await adminUpdateReport(admin.id, reportId, status);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
