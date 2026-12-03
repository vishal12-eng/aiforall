import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { adminGetAnalyticsSummary } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const summary = await adminGetAnalyticsSummary();
    return NextResponse.json(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
