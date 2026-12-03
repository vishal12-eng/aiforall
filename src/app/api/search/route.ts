import { NextRequest, NextResponse } from "next/server";
import { listCategories, listTasks, listTools } from "@/lib/db/catalog-repo";
import { trackAnalyticsEvent } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";

export async function GET(request: NextRequest) {
  try {
    const q = (request.nextUrl.searchParams.get("q") || "").trim();
    const freeOnly = request.nextUrl.searchParams.get("free") === "true";

    if (q.length >= 2) {
      await trackAnalyticsEvent({
        eventType: "search",
        metadata: { query: q, type: "autocomplete" },
      });
    }

    const [{ tools }, categories, tasks] = await Promise.all([
      listTools({ search: q || undefined, freeOnly, limit: 6 }),
      listCategories(),
      listTasks({ search: q || undefined }),
    ]);

    const lower = q.toLowerCase();
    const matchedCategories = q
      ? categories
          .filter(
            (c) =>
              c.name.toLowerCase().includes(lower) ||
              c.description.toLowerCase().includes(lower)
          )
          .slice(0, 4)
      : categories.slice(0, 4);

    return NextResponse.json({
      tools,
      categories: matchedCategories,
      tasks: tasks.slice(0, 4),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
