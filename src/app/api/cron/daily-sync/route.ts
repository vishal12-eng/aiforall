import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { runDailyAiToolsSync, type SyncWindowMode } from "@/lib/import/daily-sync";

async function isAuthorizedCronRequest(request: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const url = new URL(request.url);
  if (cronSecret && url.searchParams.get("secret") === cronSecret) {
    return true;
  }
  const user = await getCurrentUser();
  return Boolean(user && user.role === "admin");
}

async function handleSync(request: Request) {
  try {
    if (!(await isAuthorizedCronRequest(request))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const windowMode: SyncWindowMode =
      url.searchParams.get("window") === "weekly" ? "weekly" : "daily";
    const summary = await runDailyAiToolsSync({
      window: windowMode,
      adminId: null,
      maxPerSource: 16,
    });
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  return handleSync(request);
}

export async function POST(request: Request) {
  return handleSync(request);
}
