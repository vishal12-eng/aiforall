import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import {
  getUserFavoriteIds,
  getUserFavoriteTools,
  toggleFavorite,
} from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";

const favSchema = z.object({ tool_id: z.string().min(1) });

export async function GET() {
  try {
    const user = await requireUser();
    const [favoriteIds, tools] = await Promise.all([
      getUserFavoriteIds(user.id),
      getUserFavoriteTools(user.id),
    ]);
    return NextResponse.json({ favoriteIds, tools });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const { tool_id } = favSchema.parse(body);
    const result = await toggleFavorite(user.id, tool_id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
