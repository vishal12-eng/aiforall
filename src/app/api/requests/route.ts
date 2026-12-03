import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createAIRequest,
  listAIRequests,
  upvoteAIRequest,
} from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { aiRequestSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const requests = await listAIRequests();
    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const body = await request.json();
    const parsed = aiRequestSchema.parse(body);
    const created = await createAIRequest({
      userId: user?.id ?? null,
      title: parsed.title,
      description: parsed.description,
      categoryId: parsed.category_id ?? null,
    });
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(await request.json());
    const result = await upvoteAIRequest(id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
