import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import {
  createCollection,
  deleteCollection,
  listUserCollections,
  toggleCollectionTool,
} from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";
import { collectionSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const collections = await listUserCollections(user.id);
    return NextResponse.json({ collections });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = collectionSchema.parse(body);
    const collection = await createCollection(user.id, parsed);
    return NextResponse.json({ collection }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const { collection_id, tool_id } = z
      .object({
        collection_id: z.string().min(1),
        tool_id: z.string().min(1),
      })
      .parse(body);
    const result = await toggleCollectionTool(user.id, collection_id, tool_id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const { id } = z
      .object({ id: z.string().min(1) })
      .parse(await request.json());
    await deleteCollection(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
