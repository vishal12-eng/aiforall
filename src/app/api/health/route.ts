import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getPlatformStats } from "@/lib/db/catalog-repo";

export async function GET() {
  try {
    const stats = await getPlatformStats();
    return NextResponse.json({
      status: "ok",
      database: isSupabaseConfigured() ? "supabase" : "local-sqlite",
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Database error",
      },
      { status: 500 }
    );
  }
}
