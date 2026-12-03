import { NextResponse } from "next/server";
import { listCategories } from "@/lib/db/catalog-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    const categories = await listCategories();
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}
