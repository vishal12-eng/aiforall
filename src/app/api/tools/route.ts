import { NextRequest, NextResponse } from "next/server";
import { listTools } from "@/lib/db/catalog-repo";
import { handleApiError } from "@/lib/http";
import type { ToolQueryOptions } from "@/types/database";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawWindow = sp.get("window");
    const launchWindow =
      rawWindow === "daily" ||
      rawWindow === "weekly" ||
      rawWindow === "monthly"
        ? rawWindow
        : undefined;
    const options: ToolQueryOptions = {
      search: sp.get("q") || sp.get("search") || undefined,
      category: sp.get("category") || undefined,
      pricing: sp.get("pricing") || undefined,
      platform: sp.get("platform") || undefined,
      letter: sp.get("letter") || undefined,
      sort: (sp.get("sort") as ToolQueryOptions["sort"]) || "newest",
      featured: sp.get("featured") === "true" ? true : undefined,
      trending: sp.get("trending") === "true" ? true : undefined,
      editorsChoice: sp.get("editorsChoice") === "true" ? true : undefined,
      freeOnly: sp.get("free") === "true" ? true : undefined,
      openSourceOnly: sp.get("openSource") === "true" ? true : undefined,
      verifiedOnly: sp.get("verified") === "true" ? true : undefined,
      hasApiOnly: sp.get("hasApi") === "true" ? true : undefined,
      taskSlug: sp.get("task") || undefined,
      launchWindow,
      page: Number(sp.get("page") || 1),
      limit: Number(sp.get("limit") || 18),
    };
    const result = await listTools(options);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
