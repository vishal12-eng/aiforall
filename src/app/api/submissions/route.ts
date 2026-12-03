import { NextResponse } from "next/server";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { createSubmission, listUserSubmissions } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { submissionSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const submissions = await listUserSubmissions(user.id);
    return NextResponse.json({ submissions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`submission:${ip}`, 8, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many submissions from this IP. Please wait a minute." },
        { status: 429 }
      );
    }

    const user = await getCurrentUser();
    const body = await request.json();
    const parsed = submissionSchema.parse(body);
    const submission = await createSubmission({
      ...parsed,
      userId: user?.id ?? null,
    });
    return NextResponse.json({ submission }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
