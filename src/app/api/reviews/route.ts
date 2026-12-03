import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { listUserReviews, upsertReview } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { reviewSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const reviews = await listUserReviews(user.id);
    return NextResponse.json({ reviews });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`review:${user.id}:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit reached for reviews. Try again shortly." },
        { status: 429 }
      );
    }
    const body = await request.json();
    const parsed = reviewSchema.parse(body);
    const review = await upsertReview({
      userId: user.id,
      toolId: parsed.tool_id,
      rating: parsed.rating,
      comment: parsed.comment,
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
