import { NextRequest, NextResponse } from "next/server";
import { discoverToolsByTask } from "@/lib/ai/semantic-search";
import { listTasks } from "@/lib/db/catalog-repo";
import { trackAnalyticsEvent } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim();
    if (q) {
      await trackAnalyticsEvent({
        eventType: "search",
        metadata: { query: q, type: "task" },
      });
      const discovery = await discoverToolsByTask(q);
      return NextResponse.json(discovery);
    }
    const popularOnly =
      request.nextUrl.searchParams.get("popular") === "true";
    const tasks = await listTasks({ popularOnly });
    return NextResponse.json({ tasks });
  } catch (error) {
    return handleApiError(error);
  }
}
