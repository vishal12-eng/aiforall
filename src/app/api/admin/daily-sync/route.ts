import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getLaunchDigest } from "@/lib/db/catalog-repo";
import { handleApiError } from "@/lib/http";
import { runDailyAiToolsSync } from "@/lib/import/daily-sync";

const schema = z.object({
  window: z.enum(["daily", "weekly"]).default("daily"),
});

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const raw = await request.json().catch(() => ({}));
    const parsed = schema.parse(raw);

    const summary = await runDailyAiToolsSync({
      window: parsed.window,
      adminId: admin.id,
      maxPerSource: 16,
    });
    const digest = await getLaunchDigest();

    return NextResponse.json({ ok: true, summary, digest });
  } catch (error) {
    return handleApiError(error);
  }
}
