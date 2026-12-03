import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminListReviews, adminModerateReview } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const reviews = await adminListReviews();
    return NextResponse.json({ reviews });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const { reviewId, status } = z
      .object({
        reviewId: z.string().min(1),
        status: z.enum(["published", "flagged", "removed"]),
      })
      .parse(await request.json());
    await adminModerateReview(admin.id, reviewId, status);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
