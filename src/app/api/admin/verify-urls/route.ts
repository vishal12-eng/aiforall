import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { verifyToolUrlsBatch } from "@/lib/import/tool-importer";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => ({}));
    const limit = Math.min(25, Math.max(1, Number(body.limit || 8)));
    const results = await verifyToolUrlsBatch(admin.id, limit);
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    return handleApiError(error);
  }
}
