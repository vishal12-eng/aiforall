import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import {
  adminListSubmissions,
  adminReviewSubmission,
} from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const submissions = await adminListSubmissions();
    return NextResponse.json({ submissions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = z
      .object({
        submissionId: z.string().min(1),
        decision: z.enum(["approved", "rejected"]),
        adminNotes: z.string().max(500).optional(),
      })
      .parse(body);

    const result = await adminReviewSubmission({
      adminId: admin.id,
      submissionId: parsed.submissionId,
      decision: parsed.decision,
      adminNotes: parsed.adminNotes,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
