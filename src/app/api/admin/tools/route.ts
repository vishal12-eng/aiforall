import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import {
  adminDeleteTool,
  adminUpsertTool,
  recordAuditLog,
} from "@/lib/db/admin-repo";
import { listTools } from "@/lib/db/catalog-repo";
import { executeSql } from "@/lib/db/local-db";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { handleApiError } from "@/lib/http";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { adminToolSchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const sp = request.nextUrl.searchParams;
    const q = sp.get("q") || undefined;
    const filter = sp.get("filter") || "all";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(100, Math.max(10, Number(sp.get("limit") || 50)));

    const result = await listTools({
      search: q,
      status: "all",
      includeInactive: true,
      verifiedOnly: filter === "verified" ? true : undefined,
      limit: 5000,
    });

    let items = result.tools;
    if (filter === "pending_verification") {
      items = items.filter((t) => t.verification_status === "pending");
    } else if (filter === "discontinued") {
      items = items.filter((t) => !t.is_active || t.status === "archived");
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return NextResponse.json({
      tools: items.slice(offset, offset + limit),
      total,
      page: safePage,
      totalPages,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = adminToolSchema.parse(body);
    const saved = await adminUpsertTool(admin.id, {
      ...parsed,
      logo_url: parsed.logo_url || null,
    });
    return NextResponse.json({ tool: saved });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = z
      .object({
        toolIds: z.array(z.string().min(1)).min(1).max(200),
        action: z.enum([
          "verify",
          "reject",
          "discontinue",
          "activate",
          "assign_category",
        ]),
        category_id: z.string().optional(),
      })
      .parse(body);

    const now = new Date().toISOString();

    if (isSupabaseConfigured()) {
      const supabase = isServiceRoleConfigured()
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();

      if (parsed.action === "verify") {
        await supabase
          .from("tools")
          .update({
            is_verified: true,
            verification_status: "verified",
            status: "published",
            is_active: true,
            last_verified_at: now,
          })
          .in("id", parsed.toolIds);
      } else if (parsed.action === "reject") {
        await supabase
          .from("tools")
          .update({
            is_verified: false,
            verification_status: "rejected",
            status: "archived",
            is_active: false,
          })
          .in("id", parsed.toolIds);
      } else if (parsed.action === "discontinue") {
        await supabase
          .from("tools")
          .update({ is_active: false })
          .in("id", parsed.toolIds);
      } else if (parsed.action === "activate") {
        await supabase
          .from("tools")
          .update({ is_active: true, status: "published" })
          .in("id", parsed.toolIds);
      } else if (parsed.action === "assign_category" && parsed.category_id) {
        await supabase
          .from("tools")
          .update({ category_id: parsed.category_id })
          .in("id", parsed.toolIds);
      }
    } else {
      const placeholders = parsed.toolIds.map(() => "?").join(",");
      if (parsed.action === "verify") {
        await executeSql(
          `UPDATE tools SET is_verified = 1, verification_status = 'verified', status = 'published', is_active = 1, last_verified_at = ? WHERE id IN (${placeholders})`,
          [now, ...parsed.toolIds]
        );
      } else if (parsed.action === "reject") {
        await executeSql(
          `UPDATE tools SET is_verified = 0, verification_status = 'rejected', status = 'archived', is_active = 0 WHERE id IN (${placeholders})`,
          parsed.toolIds
        );
      } else if (parsed.action === "discontinue") {
        await executeSql(
          `UPDATE tools SET is_active = 0 WHERE id IN (${placeholders})`,
          parsed.toolIds
        );
      } else if (parsed.action === "activate") {
        await executeSql(
          `UPDATE tools SET is_active = 1, status = 'published' WHERE id IN (${placeholders})`,
          parsed.toolIds
        );
      } else if (parsed.action === "assign_category" && parsed.category_id) {
        await executeSql(
          `UPDATE tools SET category_id = ? WHERE id IN (${placeholders})`,
          [parsed.category_id, ...parsed.toolIds]
        );
      }
    }

    await recordAuditLog({
      adminId: admin.id,
      action: `bulk_${parsed.action}`,
      targetType: "tools",
      targetId: `${parsed.toolIds.length}_items`,
    });

    return NextResponse.json({ ok: true, updated: parsed.toolIds.length });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const admin = await requireAdmin();
    const { id } = z.object({ id: z.string().min(1) }).parse(await request.json());
    await adminDeleteTool(admin.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
