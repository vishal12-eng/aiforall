import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminListUsers, adminUpdateUser } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    const users = await adminListUsers();
    return NextResponse.json({ users });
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
        userId: z.string().min(1),
        role: z.enum(["user", "admin"]).optional(),
        is_suspended: z.boolean().optional(),
      })
      .parse(body);
    await adminUpdateUser({ adminId: admin.id, ...parsed });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
