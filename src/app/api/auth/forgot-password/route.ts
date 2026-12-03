import { NextResponse } from "next/server";
import { requestPasswordReset } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = forgotPasswordSchema.parse(body);
    await requestPasswordReset(parsed.email);
    return NextResponse.json({
      message:
        "If an account exists for this email, reset instructions have been processed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
