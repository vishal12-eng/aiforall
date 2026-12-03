import { NextResponse } from "next/server";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { updateUserProfile } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { profileUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = profileUpdateSchema.parse(body);
    await updateUserProfile(user.id, parsed);
    const updated = await getCurrentUser();
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
