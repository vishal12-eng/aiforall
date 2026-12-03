import { NextResponse } from "next/server";
import { subscribeNewsletter } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { newsletterSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`newsletter:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { email } = newsletterSchema.parse(body);
    const result = await subscribeNewsletter(email);
    return NextResponse.json({
      ok: true,
      alreadySubscribed: result.alreadySubscribed,
      message: result.alreadySubscribed
        ? "You are already subscribed to AiFORALL updates."
        : "Subscribed! Welcome to AiFORALL weekly AI discoveries.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
