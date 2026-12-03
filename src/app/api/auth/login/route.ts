import { NextResponse } from "next/server";
import { signInUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { signInSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = signInSchema.parse(body);
    const user = await signInUser(parsed);
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
