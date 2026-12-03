import { NextResponse } from "next/server";
import { createContactMessage } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { contactSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`contact:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many messages sent. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactSchema.parse(body);
    await createContactMessage(parsed);
    return NextResponse.json(
      { ok: true, message: "Your message has been received." },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
