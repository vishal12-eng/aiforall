import { NextResponse } from "next/server";
import { z } from "zod";
import { trackAnalyticsEvent } from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";

const analyticsSchema = z.object({
  tool_id: z.string().nullable().optional(),
  event_type: z.enum([
    "page_view",
    "tool_view",
    "outbound_click",
    "search",
    "save",
  ]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = analyticsSchema.parse(body);
    await trackAnalyticsEvent({
      toolId: parsed.tool_id,
      eventType: parsed.event_type,
      metadata: parsed.metadata,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
