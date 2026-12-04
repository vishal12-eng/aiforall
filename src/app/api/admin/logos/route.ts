import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import {
  adminBulkUpdateLogos,
  adminListAuditLogs,
  adminUpdateToolLogo,
} from "@/lib/db/admin-repo";
import { listTools } from "@/lib/db/catalog-repo";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { handleApiError } from "@/lib/http";
import { verifyLogoAssetUrl } from "@/lib/import/logo-verifier";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { adminLogoUpdateSchema } from "@/lib/validation/schemas";

const MAX_LOGO_BYTES = 512 * 1024; // 512 KB max

function validateImageBytes(
  buf: Buffer,
  mime: string
): { valid: boolean; ext: "svg" | "png" | "webp"; format: "SVG" | "PNG" | "WebP"; reason?: string } {
  if (buf.byteLength === 0 || buf.byteLength > MAX_LOGO_BYTES) {
    return { valid: false, ext: "png", format: "PNG", reason: "File size must be between 1 byte and 512 KB." };
  }
  if (mime === "image/png") {
    const isPng =
      buf.byteLength >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    return isPng
      ? { valid: true, ext: "png", format: "PNG" }
      : { valid: false, ext: "png", format: "PNG", reason: "Invalid PNG magic bytes." };
  }
  if (mime === "image/webp") {
    const isWebp =
      buf.byteLength >= 12 &&
      buf.toString("ascii", 0, 4) === "RIFF" &&
      buf.toString("ascii", 8, 12) === "WEBP";
    return isWebp
      ? { valid: true, ext: "webp", format: "WebP" }
      : { valid: false, ext: "webp", format: "WebP", reason: "Invalid WebP header." };
  }
  if (mime === "image/svg+xml") {
    const svgText = buf.toString("utf8");
    const lower = svgText.toLowerCase();
    if (!lower.includes("<svg")) {
      return { valid: false, ext: "svg", format: "SVG", reason: "Invalid SVG document." };
    }
    if (
      lower.includes("<script") ||
      /\bon[a-z]+\s*=/.test(lower) ||
      lower.includes("javascript:") ||
      lower.includes("<foreignobject")
    ) {
      return { valid: false, ext: "svg", format: "SVG", reason: "Unsafe SVG content rejected." };
    }
    return { valid: true, ext: "svg", format: "SVG" };
  }
  return { valid: false, ext: "png", format: "PNG", reason: "Only SVG, PNG, and WebP logos are allowed." };
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const sp = request.nextUrl.searchParams;
    const q = sp.get("q")?.trim() || "";
    const statusFilter = sp.get("status") || "all";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(100, Math.max(10, Number(sp.get("limit") || 40)));

    const [{ tools }, auditLogs] = await Promise.all([
      listTools({
        search: q || undefined,
        status: "all",
        includeInactive: true,
        limit: 5000,
      }),
      adminListAuditLogs(),
    ]);

    const stats = {
      total: tools.length,
      verified: tools.filter((t) => t.logo_status === "verified").length,
      missing: tools.filter((t) => t.logo_status === "missing").length,
      broken: tools.filter((t) => t.logo_status === "broken").length,
      unverified: tools.filter((t) => t.logo_status === "unverified").length,
    };

    const filtered =
      statusFilter === "all"
        ? tools
        : tools.filter((t) => t.logo_status === statusFilter);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return NextResponse.json({
      tools: filtered.slice(offset, offset + limit),
      total,
      page: safePage,
      totalPages,
      stats,
      logoAuditLogs: auditLogs.filter(
        (l) => l.target_type === "tool_logo" || l.target_type === "tool_logos"
      ),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();

    if (Array.isArray(body?.toolIds)) {
      const bulk = z
        .object({
          toolIds: z.array(z.string().min(1)).min(1).max(200),
          action: z.enum([
            "verify",
            "mark_missing",
            "mark_broken",
            "mark_unverified",
          ]),
        })
        .parse(body);

      const updated = await adminBulkUpdateLogos(
        admin.id,
        bulk.toolIds,
        bulk.action
      );
      return NextResponse.json({ ok: true, updated });
    }

    const parsed = adminLogoUpdateSchema.parse(body);
    let inferredFormat = parsed.logo_format ?? null;

    if (body?.probeAsset && parsed.logo_url && parsed.logo_url.startsWith("http")) {
      const check = await verifyLogoAssetUrl(parsed.logo_url, 7000);
      if (!check.ok) {
        await adminUpdateToolLogo(admin.id, {
          ...parsed,
          logo_status: "broken",
          logo_notes:
            parsed.logo_notes || `Asset URL failed live probe (HTTP ${check.status})`,
        });
        return NextResponse.json(
          { ok: false, status: "broken", error: `Logo URL returned HTTP ${check.status}` },
          { status: 422 }
        );
      }
      inferredFormat = check.format ?? inferredFormat;
    }

    await adminUpdateToolLogo(admin.id, {
      ...parsed,
      logo_format: inferredFormat,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const toolId = String(formData.get("toolId") || "");
      const sourceUrl = String(formData.get("sourceUrl") || "").trim() || null;

      if (!toolId || !(file instanceof File)) {
        return NextResponse.json(
          { error: "toolId and image file are required." },
          { status: 400 }
        );
      }

      const buf = Buffer.from(await file.arrayBuffer());
      const check = validateImageBytes(buf, file.type);
      if (!check.valid) {
        return NextResponse.json({ error: check.reason }, { status: 400 });
      }

      const { tools } = await listTools({
        status: "all",
        includeInactive: true,
        limit: 5000,
      });
      const tool = tools.find((t) => t.id === toolId);
      if (!tool) {
        return NextResponse.json({ error: "Tool not found." }, { status: 404 });
      }

      let publicUrl: string;
      const safeName = `${tool.slug}.${check.ext}`;

      if (isSupabaseConfigured()) {
        const supabase = isServiceRoleConfigured()
          ? createSupabaseAdminClient()
          : await createSupabaseServerClient();
        const storagePath = `logos/${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from("aiforall-media")
          .upload(storagePath, buf, {
            contentType: file.type,
            upsert: true,
          });
        if (uploadErr) {
          return NextResponse.json({ error: uploadErr.message }, { status: 500 });
        }
        const { data: pub } = supabase.storage
          .from("aiforall-media")
          .getPublicUrl(storagePath);
        publicUrl = pub.publicUrl;
      } else {
        if (process.env.VERCEL === "1") {
          return NextResponse.json(
            {
              error:
                "Direct file upload requires Supabase Storage in serverless production. Paste an official https:// asset URL instead.",
            },
            { status: 400 }
          );
        }
        const dir = path.join(process.cwd(), "public", "logos");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, safeName), buf);
        publicUrl = `/logos/${safeName}`;
      }

      await adminUpdateToolLogo(admin.id, {
        toolId,
        logo_url: publicUrl,
        logo_source_url: sourceUrl || tool.website_url,
        logo_status: "verified",
        logo_format: check.format,
        logo_alt_text: `${tool.name} official logo`,
        logo_notes: "Authorized official logo asset uploaded by admin",
      });

      return NextResponse.json({ ok: true, logo_url: publicUrl, logo_status: "verified" });
    }

    // JSON batch broken-URL probe
    const body = await request.json();
    const parsed = z
      .object({
        limit: z.number().int().min(1).max(30).default(15),
        statusFilter: z.enum(["verified", "unverified", "broken"]).optional(),
      })
      .parse(body);

    const { tools } = await listTools({
      status: "all",
      includeInactive: true,
      limit: 5000,
    });

    const targets = tools
      .filter(
        (t) =>
          t.logo_url &&
          t.logo_url.startsWith("http") &&
          (!parsed.statusFilter || t.logo_status === parsed.statusFilter)
      )
      .slice(0, parsed.limit);

    const results: Array<{
      id: string;
      name: string;
      logo_url: string;
      ok: boolean;
      status: number;
      format: string | null;
    }> = [];

    for (const tool of targets) {
      const check = await verifyLogoAssetUrl(tool.logo_url as string, 6000);
      if (!check.ok && tool.logo_status !== "broken") {
        await adminUpdateToolLogo(admin.id, {
          toolId: tool.id,
          logo_url: tool.logo_url,
          logo_source_url: tool.logo_source_url,
          logo_status: "broken",
          logo_format: tool.logo_format,
          logo_alt_text: tool.logo_alt_text,
          logo_notes: `Batch probe failed (HTTP ${check.status})`,
        });
      } else if (check.ok && tool.logo_status === "broken") {
        await adminUpdateToolLogo(admin.id, {
          toolId: tool.id,
          logo_url: tool.logo_url,
          logo_source_url: tool.logo_source_url || tool.website_url,
          logo_status: "verified",
          logo_format: check.format ?? tool.logo_format,
          logo_alt_text: tool.logo_alt_text || `${tool.name} official logo`,
          logo_notes: "Recovered and verified during admin batch probe",
        });
      }
      results.push({
        id: tool.id,
        name: tool.name,
        logo_url: tool.logo_url as string,
        ok: check.ok,
        status: check.status,
        format: check.format,
      });
    }

    return NextResponse.json({ ok: true, results });
  } catch (error) {
    return handleApiError(error);
  }
}
