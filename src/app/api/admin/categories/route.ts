import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminDeleteCategory, adminUpsertCategory } from "@/lib/db/admin-repo";
import { handleApiError } from "@/lib/http";
import { adminCategorySchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = adminCategorySchema.parse(body);
    await adminUpsertCategory(admin.id, parsed);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const admin = await requireAdmin();
    const { id } = z.object({ id: z.string().min(1) }).parse(await request.json());
    await adminDeleteCategory(admin.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
