import { NextResponse } from "next/server";
import { getLaunchDigest, listTools } from "@/lib/db/catalog-repo";
import { handleApiError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [digest, dailyToolsRes, weeklyToolsRes] = await Promise.all([
      getLaunchDigest(),
      listTools({ launchWindow: "daily", sort: "newest", limit: 12 }),
      listTools({ launchWindow: "weekly", sort: "newest", limit: 18 }),
    ]);

    return NextResponse.json({
      ...digest,
      dailyTools: dailyToolsRes.tools,
      weeklyTools: weeklyToolsRes.tools,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
