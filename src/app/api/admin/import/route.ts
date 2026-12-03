import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  discoverFromAuthorizedPublicApi,
  importToolBatch,
  listImportLogs,
  parseCsvToolImport,
  type ImportToolCandidate,
} from "@/lib/import/tool-importer";

export async function GET() {
  try {
    await requireAdmin();
    const logs = await listImportLogs();
    return NextResponse.json({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();

    const modeSchema = z.discriminatedUnion("mode", [
      z.object({
        mode: z.literal("csv"),
        csvText: z.string().min(10).max(2_000_000),
        sourceName: z.string().max(120).default("CSV Bulk Upload"),
        publishImmediately: z.boolean().default(true),
      }),
      z.object({
        mode: z.literal("json"),
        items: z
          .array(
            z.object({
              name: z.string().min(2),
              website_url: z.string().url(),
              short_description: z.string().optional().default(""),
              category: z.string().optional(),
              pricing_model: z.string().optional(),
              company_name: z.string().optional(),
              platforms: z.array(z.string()).optional(),
              has_api: z.boolean().optional(),
              is_open_source: z.boolean().optional(),
            })
          )
          .min(1)
          .max(1000),
        sourceName: z.string().max(120).default("JSON Bulk Upload"),
        publishImmediately: z.boolean().default(true),
      }),
      z.object({
        mode: z.literal("api"),
        provider: z.enum(["github-ai", "huggingface-spaces"]),
      }),
    ]);

    const parsed = modeSchema.parse(body);
    if (parsed.mode === "csv") {
      const items = parseCsvToolImport(parsed.csvText);
      if (items.length === 0) {
        return NextResponse.json(
          { error: "No valid rows found in CSV." },
          { status: 400 }
        );
      }
      const summary = await importToolBatch({
        adminId: admin.id,
        items,
        sourceType: "csv",
        sourceName: parsed.sourceName,
        publishImmediately: parsed.publishImmediately,
      });
      return NextResponse.json({ ok: true, summary });
    }

    if (parsed.mode === "json") {
      const items: ImportToolCandidate[] = parsed.items.map((item) => ({
        ...item,
        short_description:
          item.short_description || `${item.name} AI software platform.`,
      }));
      const summary = await importToolBatch({
        adminId: admin.id,
        items,
        sourceType: "json",
        sourceName: parsed.sourceName,
        publishImmediately: parsed.publishImmediately,
      });
      return NextResponse.json({ ok: true, summary });
    }

    const summary = await discoverFromAuthorizedPublicApi(
      admin.id,
      parsed.provider
    );
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    return handleApiError(error);
  }
}
