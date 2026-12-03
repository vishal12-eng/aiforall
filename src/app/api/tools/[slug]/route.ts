import { NextResponse } from "next/server";
import { getToolBySlug } from "@/lib/db/catalog-repo";
import { handleApiError } from "@/lib/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const data = await getToolBySlug(slug);
    if (!data.tool) {
      return NextResponse.json({ error: "Tool not found." }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
