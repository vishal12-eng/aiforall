import { NextResponse } from "next/server";
import { signOutUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";

export async function POST() {
  try {
    await signOutUser();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
