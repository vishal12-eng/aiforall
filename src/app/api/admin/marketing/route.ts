import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import {
  adminListAds,
  adminListNewsletter,
  adminUpsertAd,
} from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const [newsletter, ads] = await Promise.all([
      adminListNewsletter(),
      adminListAds(),
    ]);
    return NextResponse.json({ newsletter, ads });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const parsed = z
      .object({
        id: z.string().optional(),
        title: z.string().min(3).max(120),
        subtitle: z.string().max(240).optional(),
        sponsor_name: z.string().min(2).max(80),
        target_url: z.string().url().max(300),
        placement: z.enum(["homepage_banner", "sidebar", "category_sponsored"]),
        status: z.enum(["active", "paused"]),
      })
      .parse(await request.json());
    await adminUpsertAd(admin.id, parsed);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
