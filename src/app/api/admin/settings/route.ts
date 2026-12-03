import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { adminSaveSettings, getSiteSettings } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const settings = await getSiteSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    await adminSaveSettings(admin.id, body.settings ?? body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
