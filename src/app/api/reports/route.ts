import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createReport } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { reportSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`report:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many reports submitted. Please try again later." },
        { status: 429 }
      );
    }

    const user = await getCurrentUser();
    const body = await request.json();
    const parsed = reportSchema.parse(body);
    await createReport({
      userId: user?.id ?? null,
      toolId: parsed.tool_id,
      reason: parsed.reason,
      details: parsed.details,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
