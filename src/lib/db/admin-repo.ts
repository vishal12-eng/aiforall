import crypto from "crypto";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { executeSql, queryAll, queryOne } from "@/lib/db/local-db";
import {
  mapAdRow,
  mapReportRow,
  mapReviewRow,
  mapSubmissionRow,
} from "@/lib/db/mappers";
import { normalizeUrl, slugify } from "@/lib/utils";
import type {
  AdvertisementItem,
  LogoStatus,
  PricingModel,
  Profile,
  Report,
  Review,
  Submission,
  ToolStatus,
  VerificationStatus,
} from "@/types/database";

async function getAdminSupabase() {
  if (isServiceRoleConfigured()) return createSupabaseAdminClient();
  return createSupabaseServerClient();
}

export async function recordAuditLog(params: {
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await getAdminSupabase();
      await supabase.from("admin_audit_logs").insert({
        admin_id: params.adminId,
        action: params.action,
        target_type: params.targetType,
        target_id: params.targetId,
        details: params.details ?? {},
      });
      return;
    }
    await executeSql(
      "INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        crypto.randomUUID(),
        params.adminId,
        params.action,
        params.targetType,
        params.targetId,
        JSON.stringify(params.details ?? {}),
        new Date().toISOString(),
      ]
    );
  } catch {
    // Non-blocking audit log fallback
  }
}

export async function getAdminOverview() {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const [
      tools,
      activeTools,
      pendingVerif,
      verifiedLogos,
      missingLogos,
      brokenLogos,
      unverifiedLogos,
      cats,
      users,
      subs,
      revs,
      visits,
      clicks,
      news,
    ] = await Promise.all([
      supabase.from("tools").select("id", { count: "exact", head: true }),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true)
        .eq("status", "published"),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("verification_status", "pending"),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("logo_status", "verified"),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("logo_status", "missing"),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("logo_status", "broken"),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("logo_status", "unverified"),
      supabase.from("categories").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supabase.from("reviews").select("id", { count: "exact", head: true }),
      supabase
        .from("tool_analytics")
        .select("id", { count: "exact", head: true })
        .in("event_type", ["page_view", "tool_view"]),
      supabase
        .from("tool_analytics")
        .select("id", { count: "exact", head: true })
        .eq("event_type", "outbound_click"),
      supabase
        .from("newsletter")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
    ]);

    return {
      totalTools: tools.count ?? 0,
      activeTools: activeTools.count ?? 0,
      pendingVerificationTools: pendingVerif.count ?? 0,
      verifiedLogos: verifiedLogos.count ?? 0,
      missingLogos: missingLogos.count ?? 0,
      brokenLogos: brokenLogos.count ?? 0,
      unverifiedLogos: unverifiedLogos.count ?? 0,
      duplicateCount: 0,
      totalCategories: cats.count ?? 0,
      totalUsers: users.count ?? 0,
      pendingSubmissions: subs.count ?? 0,
      totalReviews: revs.count ?? 0,
      websiteVisits: visits.count ?? 0,
      toolClicks: clicks.count ?? 0,
      newsletterSubscribers: news.count ?? 0,
    };
  }

  const row = await queryOne<Record<string, number>>(`
    SELECT
      (SELECT COUNT(*) FROM tools) AS totalTools,
      (SELECT COUNT(*) FROM tools WHERE is_active = 1 AND status = 'published') AS activeTools,
      (SELECT COUNT(*) FROM tools WHERE verification_status = 'pending') AS pendingVerificationTools,
      (SELECT COUNT(*) FROM tools WHERE logo_status = 'verified') AS verifiedLogos,
      (SELECT COUNT(*) FROM tools WHERE logo_status = 'missing' OR logo_url IS NULL OR trim(logo_url) = '') AS missingLogos,
      (SELECT COUNT(*) FROM tools WHERE logo_status = 'broken') AS brokenLogos,
      (SELECT COUNT(*) FROM tools WHERE logo_status = 'unverified') AS unverifiedLogos,
      (SELECT COUNT(*) - COUNT(DISTINCT COALESCE(normalized_url, LOWER(website_url))) FROM tools) AS duplicateCount,
      (SELECT COUNT(*) FROM categories) AS totalCategories,
      (SELECT COUNT(*) FROM profiles) AS totalUsers,
      (SELECT COUNT(*) FROM submissions WHERE status = 'pending') AS pendingSubmissions,
      (SELECT COUNT(*) FROM reviews) AS totalReviews,
      (SELECT COUNT(*) FROM tool_analytics WHERE event_type IN ('page_view', 'tool_view')) AS websiteVisits,
      (SELECT COUNT(*) FROM tool_analytics WHERE event_type = 'outbound_click') AS toolClicks,
      (SELECT COUNT(*) FROM newsletter WHERE status = 'active') AS newsletterSubscribers
  `);
  return {
    totalTools: Number(row?.totalTools ?? 0),
    activeTools: Number(row?.activeTools ?? 0),
    pendingVerificationTools: Number(row?.pendingVerificationTools ?? 0),
    verifiedLogos: Number(row?.verifiedLogos ?? 0),
    missingLogos: Number(row?.missingLogos ?? 0),
    brokenLogos: Number(row?.brokenLogos ?? 0),
    unverifiedLogos: Number(row?.unverifiedLogos ?? 0),
    duplicateCount: Math.max(0, Number(row?.duplicateCount ?? 0)),
    totalCategories: Number(row?.totalCategories ?? 0),
    totalUsers: Number(row?.totalUsers ?? 0),
    pendingSubmissions: Number(row?.pendingSubmissions ?? 0),
    totalReviews: Number(row?.totalReviews ?? 0),
    websiteVisits: Number(row?.websiteVisits ?? 0),
    toolClicks: Number(row?.toolClicks ?? 0),
    newsletterSubscribers: Number(row?.newsletterSubscribers ?? 0),
  };
}

export async function adminUpsertTool(
  adminId: string,
  payload: {
    id?: string;
    name: string;
    short_description: string;
    description: string;
    website_url: string;
    logo_url?: string | null;
    logo_source_url?: string | null;
    logo_status?: LogoStatus;
    logo_format?: string | null;
    logo_alt_text?: string | null;
    logo_notes?: string | null;
    category_id: string;
    secondary_categories?: string[];
    pricing_model: PricingModel;
    pricing_details?: string;
    starting_price?: string;
    company_name?: string;
    launch_date?: string | null;
    features?: string[];
    use_cases?: string[];
    pros?: string[];
    limitations?: string[];
    platforms?: string[];
    tags?: string[];
    keywords?: string[];
    screenshots?: string[];
    is_featured?: boolean;
    is_sponsored?: boolean;
    is_editors_choice?: boolean;
    is_trending?: boolean;
    is_verified?: boolean;
    is_active?: boolean;
    has_api?: boolean;
    is_open_source?: boolean;
    verification_status?: VerificationStatus;
    source_url?: string | null;
    status?: ToolStatus;
  }
): Promise<{ id: string; slug: string }> {
  const now = new Date().toISOString();
  const baseSlug = slugify(payload.name);
  const normUrl = normalizeUrl(payload.website_url);
  const isFree =
    payload.pricing_model === "Free" || payload.pricing_model === "Open Source";
  const hasFreeTrial = payload.pricing_model === "Free Trial";
  const verifStatus: VerificationStatus =
    payload.verification_status ?? (payload.is_verified ? "verified" : "pending");
  const cleanLogoUrl = payload.logo_url?.trim() ? payload.logo_url.trim() : null;
  const computedLogoStatus: LogoStatus =
    payload.logo_status ?? (cleanLogoUrl ? "unverified" : "missing");
  const logoVerifiedAt = computedLogoStatus === "verified" ? now : null;

  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const record = {
      name: payload.name.trim(),
      short_description: payload.short_description.trim(),
      description: payload.description.trim(),
      website_url: payload.website_url.trim(),
      normalized_url: normUrl,
      logo_url: cleanLogoUrl,
      logo_source_url: payload.logo_source_url?.trim() || null,
      logo_status: computedLogoStatus,
      logo_format: payload.logo_format?.trim() || null,
      logo_last_verified_at: logoVerifiedAt,
      logo_alt_text:
        payload.logo_alt_text?.trim() || `${payload.name.trim()} official logo`,
      logo_notes: payload.logo_notes?.trim() || null,
      category_id: payload.category_id,
      secondary_categories: payload.secondary_categories ?? [],
      pricing_model: payload.pricing_model,
      pricing_details: payload.pricing_details ?? "",
      starting_price: payload.starting_price ?? "",
      company_name: payload.company_name ?? "",
      launch_date: payload.launch_date ?? null,
      features: payload.features ?? [],
      use_cases: payload.use_cases ?? [],
      pros: payload.pros ?? [],
      limitations: payload.limitations ?? [],
      platforms: payload.platforms ?? [],
      tags: payload.tags ?? [],
      keywords: payload.keywords ?? [],
      screenshots: payload.screenshots ?? [],
      is_featured: Boolean(payload.is_featured),
      is_sponsored: Boolean(payload.is_sponsored),
      is_editors_choice: Boolean(payload.is_editors_choice),
      is_trending: Boolean(payload.is_trending),
      is_verified: verifStatus === "verified",
      is_free: isFree,
      has_free_trial: hasFreeTrial,
      is_active: payload.is_active === undefined ? true : Boolean(payload.is_active),
      has_api: Boolean(payload.has_api),
      is_open_source: Boolean(payload.is_open_source),
      verification_status: verifStatus,
      source_url: payload.source_url ?? null,
      status: payload.status ?? "published",
      last_verified_at: verifStatus === "verified" ? now : null,
    };

    if (payload.id) {
      const { data, error } = await supabase
        .from("tools")
        .update(record)
        .eq("id", payload.id)
        .select("id, slug")
        .single();
      if (error || !data) throw new Error(error?.message || "Failed to update tool.");
      await recordAuditLog({
        adminId,
        action: "update_tool",
        targetType: "tool",
        targetId: data.id,
        details: { name: payload.name },
      });
      return data;
    }

    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
    const { data: existingSlug } = await supabase
      .from("tools")
      .select("id")
      .eq("slug", baseSlug)
      .maybeSingle();

    const finalSlug = existingSlug ? uniqueSlug : baseSlug;
    const { data, error } = await supabase
      .from("tools")
      .insert({ ...record, slug: finalSlug, published_at: now })
      .select("id, slug")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed to create tool.");
    await recordAuditLog({
      adminId,
      action: "create_tool",
      targetType: "tool",
      targetId: data.id,
      details: { name: payload.name },
    });
    return data;
  }

  // Local SQLite
  if (payload.id) {
    const existing = await queryOne<{ slug: string }>(
      "SELECT slug FROM tools WHERE id = ?",
      [payload.id]
    );
    if (!existing) throw new Error("Tool not found.");
    await executeSql(
      `UPDATE tools SET
        name = ?, short_description = ?, description = ?, website_url = ?, logo_url = ?,
        logo_source_url = COALESCE(?, logo_source_url),
        logo_status = ?,
        logo_format = COALESCE(?, logo_format),
        logo_last_verified_at = COALESCE(?, logo_last_verified_at),
        logo_alt_text = COALESCE(?, logo_alt_text),
        logo_notes = COALESCE(?, logo_notes),
        category_id = ?, secondary_categories = ?, pricing_model = ?, pricing_details = ?,
        starting_price = ?, company_name = ?, launch_date = ?, features = ?, use_cases = ?,
        pros = ?, limitations = ?, platforms = ?, tags = ?, keywords = ?, screenshots = ?,
        is_featured = ?, is_sponsored = ?, is_editors_choice = ?, is_trending = ?,
        is_verified = ?, is_free = ?, has_free_trial = ?, is_active = ?, has_api = ?,
        is_open_source = ?, verification_status = ?, normalized_url = ?, source_url = ?,
        status = ?, last_verified_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        payload.name.trim(),
        payload.short_description.trim(),
        payload.description.trim(),
        payload.website_url.trim(),
        cleanLogoUrl,
        payload.logo_source_url?.trim() || null,
        computedLogoStatus,
        payload.logo_format?.trim() || null,
        logoVerifiedAt,
        payload.logo_alt_text?.trim() || null,
        payload.logo_notes?.trim() || null,
        payload.category_id,
        JSON.stringify(payload.secondary_categories ?? []),
        payload.pricing_model,
        payload.pricing_details ?? "",
        payload.starting_price ?? "",
        payload.company_name ?? "",
        payload.launch_date ?? null,
        JSON.stringify(payload.features ?? []),
        JSON.stringify(payload.use_cases ?? []),
        JSON.stringify(payload.pros ?? []),
        JSON.stringify(payload.limitations ?? []),
        JSON.stringify(payload.platforms ?? []),
        JSON.stringify(payload.tags ?? []),
        JSON.stringify(payload.keywords ?? []),
        JSON.stringify(payload.screenshots ?? []),
        payload.is_featured ? 1 : 0,
        payload.is_sponsored ? 1 : 0,
        payload.is_editors_choice ? 1 : 0,
        payload.is_trending ? 1 : 0,
        verifStatus === "verified" ? 1 : 0,
        isFree ? 1 : 0,
        hasFreeTrial ? 1 : 0,
        payload.is_active === undefined || payload.is_active ? 1 : 0,
        payload.has_api ? 1 : 0,
        payload.is_open_source ? 1 : 0,
        verifStatus,
        normUrl,
        payload.source_url ?? null,
        payload.status ?? "published",
        verifStatus === "verified" ? now : null,
        now,
        payload.id,
      ]
    );
    await recordAuditLog({
      adminId,
      action: "update_tool",
      targetType: "tool",
      targetId: payload.id,
      details: { name: payload.name },
    });
    return { id: payload.id, slug: existing.slug };
  }

  const slugConflict = await queryOne("SELECT id FROM tools WHERE slug = ?", [
    baseSlug,
  ]);
  const finalSlug = slugConflict
    ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
    : baseSlug;
  const id = crypto.randomUUID();
  await executeSql(
    `INSERT INTO tools (
      id, name, slug, logo_url, logo_source_url, logo_status, logo_format,
      logo_last_verified_at, logo_alt_text, logo_notes, description, short_description, website_url,
      category_id, secondary_categories, pricing_model, pricing_details,
      starting_price, company_name, launch_date, features, use_cases, pros,
      limitations, platforms, tags, keywords, screenshots, is_featured, is_sponsored,
      is_editors_choice, is_trending, is_verified, is_free, has_free_trial,
      is_active, has_api, is_open_source, verification_status, normalized_url,
      source_url, status, last_verified_at, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      payload.name.trim(),
      finalSlug,
      cleanLogoUrl,
      payload.logo_source_url?.trim() || null,
      computedLogoStatus,
      payload.logo_format?.trim() || null,
      logoVerifiedAt,
      payload.logo_alt_text?.trim() || `${payload.name.trim()} official logo`,
      payload.logo_notes?.trim() || null,
      payload.description.trim(),
      payload.short_description.trim(),
      payload.website_url.trim(),
      payload.category_id,
      JSON.stringify(payload.secondary_categories ?? []),
      payload.pricing_model,
      payload.pricing_details ?? "",
      payload.starting_price ?? "",
      payload.company_name ?? "",
      payload.launch_date ?? null,
      JSON.stringify(payload.features ?? []),
      JSON.stringify(payload.use_cases ?? []),
      JSON.stringify(payload.pros ?? []),
      JSON.stringify(payload.limitations ?? []),
      JSON.stringify(payload.platforms ?? []),
      JSON.stringify(payload.tags ?? []),
      JSON.stringify(payload.keywords ?? []),
      JSON.stringify(payload.screenshots ?? []),
      payload.is_featured ? 1 : 0,
      payload.is_sponsored ? 1 : 0,
      payload.is_editors_choice ? 1 : 0,
      payload.is_trending ? 1 : 0,
      verifStatus === "verified" ? 1 : 0,
      isFree ? 1 : 0,
      hasFreeTrial ? 1 : 0,
      payload.is_active === undefined || payload.is_active ? 1 : 0,
      payload.has_api ? 1 : 0,
      payload.is_open_source ? 1 : 0,
      verifStatus,
      normUrl,
      payload.source_url ?? null,
      payload.status ?? "published",
      verifStatus === "verified" ? now : null,
      now,
      now,
      now,
    ]
  );
  await recordAuditLog({
    adminId,
    action: "create_tool",
    targetType: "tool",
    targetId: id,
    details: { name: payload.name },
  });
  return { id, slug: finalSlug };
}

export async function adminDeleteTool(adminId: string, toolId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    await supabase.from("tools").delete().eq("id", toolId);
  } else {
    await executeSql("DELETE FROM tools WHERE id = ?", [toolId]);
  }
  await recordAuditLog({
    adminId,
    action: "delete_tool",
    targetType: "tool",
    targetId: toolId,
  });
}

export async function adminUpdateToolLogo(
  adminId: string,
  payload: {
    toolId: string;
    logo_url?: string | null;
    logo_source_url?: string | null;
    logo_status: LogoStatus;
    logo_format?: string | null;
    logo_alt_text?: string | null;
    logo_notes?: string | null;
  }
): Promise<void> {
  const now = new Date().toISOString();
  const cleanUrl =
    payload.logo_status === "missing"
      ? null
      : payload.logo_url?.trim() || null;
  if (payload.logo_status === "verified" && !cleanUrl) {
    throw new Error("A valid official logo_url is required to mark logo as verified.");
  }
  const verifiedAt = payload.logo_status === "verified" ? now : null;
  const sourceUrl = payload.logo_source_url?.trim() || null;

  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    await supabase
      .from("tools")
      .update({
        logo_url: cleanUrl,
        logo_source_url: sourceUrl,
        logo_status: payload.logo_status,
        logo_format: payload.logo_format?.trim() || null,
        logo_last_verified_at: verifiedAt,
        logo_alt_text: payload.logo_alt_text?.trim() || null,
        logo_notes: payload.logo_notes?.trim() || null,
        updated_at: now,
      })
      .eq("id", payload.toolId);
  } else {
    await executeSql(
      `UPDATE tools SET
        logo_url = ?,
        logo_source_url = COALESCE(?, logo_source_url),
        logo_status = ?,
        logo_format = COALESCE(?, logo_format),
        logo_last_verified_at = ?,
        logo_alt_text = COALESCE(?, logo_alt_text),
        logo_notes = COALESCE(?, logo_notes),
        updated_at = ?
       WHERE id = ?`,
      [
        cleanUrl,
        sourceUrl,
        payload.logo_status,
        payload.logo_format?.trim() || null,
        verifiedAt,
        payload.logo_alt_text?.trim() || null,
        payload.logo_notes?.trim() || null,
        now,
        payload.toolId,
      ]
    );
  }

  await recordAuditLog({
    adminId,
    action: `logo_${payload.logo_status}`,
    targetType: "tool_logo",
    targetId: payload.toolId,
    details: {
      logo_url: cleanUrl,
      logo_source_url: sourceUrl,
      logo_status: payload.logo_status,
    },
  });
}

export async function adminBulkUpdateLogos(
  adminId: string,
  toolIds: string[],
  action: "verify" | "mark_missing" | "mark_broken" | "mark_unverified"
): Promise<number> {
  if (toolIds.length === 0) return 0;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    if (action === "verify") {
      await supabase
        .from("tools")
        .update({ logo_status: "verified", logo_last_verified_at: now, updated_at: now })
        .in("id", toolIds)
        .not("logo_url", "is", null);
    } else if (action === "mark_missing") {
      await supabase
        .from("tools")
        .update({ logo_url: null, logo_status: "missing", logo_last_verified_at: null, updated_at: now })
        .in("id", toolIds);
    } else if (action === "mark_broken") {
      await supabase
        .from("tools")
        .update({ logo_status: "broken", updated_at: now })
        .in("id", toolIds);
    } else {
      await supabase
        .from("tools")
        .update({ logo_status: "unverified", logo_last_verified_at: null, updated_at: now })
        .in("id", toolIds);
    }
  } else {
    const placeholders = toolIds.map(() => "?").join(", ");
    if (action === "verify") {
      await executeSql(
        `UPDATE tools SET logo_status = 'verified', logo_last_verified_at = ?, updated_at = ? WHERE id IN (${placeholders}) AND logo_url IS NOT NULL AND trim(logo_url) != ''`,
        [now, now, ...toolIds]
      );
    } else if (action === "mark_missing") {
      await executeSql(
        `UPDATE tools SET logo_url = NULL, logo_status = 'missing', logo_last_verified_at = NULL, updated_at = ? WHERE id IN (${placeholders})`,
        [now, ...toolIds]
      );
    } else if (action === "mark_broken") {
      await executeSql(
        `UPDATE tools SET logo_status = 'broken', updated_at = ? WHERE id IN (${placeholders})`,
        [now, ...toolIds]
      );
    } else {
      await executeSql(
        `UPDATE tools SET logo_status = 'unverified', logo_last_verified_at = NULL, updated_at = ? WHERE id IN (${placeholders})`,
        [now, ...toolIds]
      );
    }
  }

  await recordAuditLog({
    adminId,
    action: `bulk_logo_${action}`,
    targetType: "tool_logos",
    targetId: `${toolIds.length}_items`,
  });
  return toolIds.length;
}

export async function adminUpsertCategory(
  adminId: string,
  payload: {
    id?: string;
    name: string;
    description: string;
    icon: string;
    seo_title?: string;
    seo_description?: string;
  }
): Promise<void> {
  const slug = slugify(payload.name);
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    if (payload.id) {
      await supabase
        .from("categories")
        .update({
          name: payload.name.trim(),
          description: payload.description.trim(),
          icon: payload.icon.trim() || "Sparkles",
          seo_title: payload.seo_title?.trim() || null,
          seo_description: payload.seo_description?.trim() || null,
        })
        .eq("id", payload.id);
    } else {
      await supabase.from("categories").insert({
        name: payload.name.trim(),
        slug,
        description: payload.description.trim(),
        icon: payload.icon.trim() || "Sparkles",
        seo_title: payload.seo_title?.trim() || null,
        seo_description: payload.seo_description?.trim() || null,
      });
    }
  } else if (payload.id) {
    await executeSql(
      "UPDATE categories SET name = ?, description = ?, icon = ?, seo_title = ?, seo_description = ? WHERE id = ?",
      [
        payload.name.trim(),
        payload.description.trim(),
        payload.icon.trim() || "Sparkles",
        payload.seo_title?.trim() || null,
        payload.seo_description?.trim() || null,
        payload.id,
      ]
    );
  } else {
    await executeSql(
      "INSERT INTO categories (id, name, slug, description, icon, seo_title, seo_description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        crypto.randomUUID(),
        payload.name.trim(),
        slug,
        payload.description.trim(),
        payload.icon.trim() || "Sparkles",
        payload.seo_title?.trim() || null,
        payload.seo_description?.trim() || null,
        new Date().toISOString(),
      ]
    );
  }
  await recordAuditLog({
    adminId,
    action: payload.id ? "update_category" : "create_category",
    targetType: "category",
    targetId: payload.id ?? slug,
    details: { name: payload.name },
  });
}

export async function adminDeleteCategory(
  adminId: string,
  categoryId: string
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", categoryId);
    if (error) throw new Error("Cannot delete category while tools belong to it.");
  } else {
    const countRow = await queryOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM tools WHERE category_id = ?",
      [categoryId]
    );
    if (Number(countRow?.cnt ?? 0) > 0) {
      throw new Error("Cannot delete category while tools belong to it.");
    }
    await executeSql("DELETE FROM categories WHERE id = ?", [categoryId]);
  }
  await recordAuditLog({
    adminId,
    action: "delete_category",
    targetType: "category",
    targetId: categoryId,
  });
}

export async function adminListSubmissions(): Promise<Submission[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("submissions")
      .select("*, categories(name)")
      .order("created_at", { ascending: false });
    return (data ?? []).map((s) =>
      mapSubmissionRow({
        ...s,
        category_name: (s.categories as { name?: string } | null)?.name,
      })
    );
  }
  const rows = await queryAll(
    `SELECT s.*, c.name AS category_name
     FROM submissions s LEFT JOIN categories c ON c.id = s.category_id
     ORDER BY s.created_at DESC`
  );
  return rows.map(mapSubmissionRow);
}

export async function adminReviewSubmission(params: {
  adminId: string;
  submissionId: string;
  decision: "approved" | "rejected";
  adminNotes?: string;
}): Promise<{ createdToolSlug?: string }> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data: sub } = await supabase
      .from("submissions")
      .select("*")
      .eq("id", params.submissionId)
      .single();
    if (!sub) throw new Error("Submission not found.");

    await supabase
      .from("submissions")
      .update({
        status: params.decision,
        admin_notes: params.adminNotes ?? "",
        reviewed_at: now,
      })
      .eq("id", params.submissionId);

    let createdToolSlug: string | undefined;
    if (params.decision === "approved" && sub.category_id) {
      const created = await adminUpsertTool(params.adminId, {
        name: sub.tool_name,
        short_description: sub.description.slice(0, 160),
        description: sub.description,
        website_url: sub.website_url,
        logo_url: sub.logo_url,
        category_id: sub.category_id,
        pricing_model: (sub.pricing_model || "Freemium") as PricingModel,
        features: sub.features ?? [],
        platforms: sub.platforms ?? [],
        tags: sub.tags ?? [],
        is_featured: sub.package_tier === "featured",
        is_sponsored: sub.package_tier === "sponsored",
        is_verified: true,
        status: "published",
      });
      createdToolSlug = created.slug;
    }

    if (sub.user_id) {
      await supabase.from("notifications").insert({
        user_id: sub.user_id,
        title:
          params.decision === "approved"
            ? "Tool Submission Approved!"
            : "Submission Update",
        message:
          params.decision === "approved"
            ? `${sub.tool_name} is now live on AiFORALL.`
            : `${sub.tool_name} was not approved. ${params.adminNotes ?? ""}`,
        link: createdToolSlug ? `/tools/${createdToolSlug}` : "/profile",
      });
    }

    await recordAuditLog({
      adminId: params.adminId,
      action: `submission_${params.decision}`,
      targetType: "submission",
      targetId: params.submissionId,
      details: { tool_name: sub.tool_name, notes: params.adminNotes },
    });

    return { createdToolSlug };
  }

  // Local SQLite
  const subRow = await queryOne<Record<string, unknown>>(
    "SELECT * FROM submissions WHERE id = ?",
    [params.submissionId]
  );
  if (!subRow) throw new Error("Submission not found.");
  const sub = mapSubmissionRow(subRow);

  await executeSql(
    "UPDATE submissions SET status = ?, admin_notes = ?, reviewed_at = ? WHERE id = ?",
    [params.decision, params.adminNotes ?? "", now, params.submissionId]
  );

  let createdToolSlug: string | undefined;
  if (params.decision === "approved" && sub.category_id) {
    const created = await adminUpsertTool(params.adminId, {
      name: sub.tool_name,
      short_description: sub.description.slice(0, 160),
      description: sub.description,
      website_url: sub.website_url,
      logo_url: sub.logo_url,
      category_id: sub.category_id,
      pricing_model: sub.pricing_model,
      features: sub.features,
      platforms: sub.platforms,
      tags: sub.tags,
      is_featured: sub.package_tier === "featured",
      is_sponsored: sub.package_tier === "sponsored",
      is_verified: true,
      status: "published",
    });
    createdToolSlug = created.slug;
  }

  if (sub.user_id) {
    await executeSql(
      "INSERT INTO notifications (id, user_id, title, message, link, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
      [
        crypto.randomUUID(),
        sub.user_id,
        params.decision === "approved"
          ? "Tool Submission Approved!"
          : "Submission Update",
        params.decision === "approved"
          ? `${sub.tool_name} is now live on AiFORALL.`
          : `${sub.tool_name} was not approved. ${params.adminNotes ?? ""}`,
        createdToolSlug ? `/tools/${createdToolSlug}` : "/profile",
        now,
      ]
    );
  }

  await recordAuditLog({
    adminId: params.adminId,
    action: `submission_${params.decision}`,
    targetType: "submission",
    targetId: params.submissionId,
    details: { tool_name: sub.tool_name, notes: params.adminNotes },
  });

  return { createdToolSlug };
}

export async function adminListUsers(): Promise<Profile[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []) as Profile[];
  }
  const rows = await queryAll("SELECT * FROM profiles ORDER BY created_at DESC");
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    avatar_url: r.avatar_url ? String(r.avatar_url) : null,
    role: r.role === "admin" ? "admin" : "user",
    is_suspended: Boolean(r.is_suspended),
    bio: String(r.bio ?? ""),
    followed_categories: [],
    created_at: String(r.created_at),
  }));
}

export async function adminUpdateUser(params: {
  adminId: string;
  userId: string;
  role?: "user" | "admin";
  is_suspended?: boolean;
}): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const updates: Record<string, unknown> = {};
    if (params.role !== undefined) updates.role = params.role;
    if (params.is_suspended !== undefined) {
      updates.is_suspended = params.is_suspended;
    }
    await supabase.from("profiles").update(updates).eq("id", params.userId);
  } else {
    if (params.role !== undefined) {
      await executeSql("UPDATE profiles SET role = ? WHERE id = ?", [
        params.role,
        params.userId,
      ]);
    }
    if (params.is_suspended !== undefined) {
      await executeSql("UPDATE profiles SET is_suspended = ? WHERE id = ?", [
        params.is_suspended ? 1 : 0,
        params.userId,
      ]);
    }
  }
  await recordAuditLog({
    adminId: params.adminId,
    action: "update_user",
    targetType: "profile",
    targetId: params.userId,
    details: { role: params.role, is_suspended: params.is_suspended },
  });
}

export async function adminListReviews(): Promise<Review[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("reviews")
      .select("*, profiles(name), tools(name, slug)")
      .order("created_at", { ascending: false });
    return (data ?? []).map((r) =>
      mapReviewRow({
        ...r,
        user_name: (r.profiles as { name?: string } | null)?.name,
        tool_name: (r.tools as { name?: string } | null)?.name,
        tool_slug: (r.tools as { slug?: string } | null)?.slug,
      })
    );
  }
  const rows = await queryAll(
    `SELECT r.*, p.name AS user_name, t.name AS tool_name, t.slug AS tool_slug
     FROM reviews r
     JOIN profiles p ON p.id = r.user_id
     JOIN tools t ON t.id = r.tool_id
     ORDER BY r.created_at DESC`
  );
  return rows.map(mapReviewRow);
}

export async function adminModerateReview(
  adminId: string,
  reviewId: string,
  status: "published" | "flagged" | "removed"
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    await supabase.from("reviews").update({ status }).eq("id", reviewId);
  } else {
    await executeSql("UPDATE reviews SET status = ? WHERE id = ?", [
      status,
      reviewId,
    ]);
  }
  await recordAuditLog({
    adminId,
    action: "moderate_review",
    targetType: "review",
    targetId: reviewId,
    details: { status },
  });
}

export async function adminListReports(): Promise<Report[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("reports")
      .select("*, tools(name, slug)")
      .order("created_at", { ascending: false });
    return (data ?? []).map((r) =>
      mapReportRow({
        ...r,
        tool_name: (r.tools as { name?: string } | null)?.name,
        tool_slug: (r.tools as { slug?: string } | null)?.slug,
      })
    );
  }
  const rows = await queryAll(
    `SELECT rep.*, t.name AS tool_name, t.slug AS tool_slug
     FROM reports rep
     JOIN tools t ON t.id = rep.tool_id
     ORDER BY rep.created_at DESC`
  );
  return rows.map(mapReportRow);
}

export async function adminUpdateReport(
  adminId: string,
  reportId: string,
  status: "open" | "resolved" | "dismissed"
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    await supabase.from("reports").update({ status }).eq("id", reportId);
  } else {
    await executeSql("UPDATE reports SET status = ? WHERE id = ?", [
      status,
      reportId,
    ]);
  }
  await recordAuditLog({
    adminId,
    action: "update_report",
    targetType: "report",
    targetId: reportId,
    details: { status },
  });
}

export async function adminListNewsletter(): Promise<
  Array<{ id: string; email: string; status: string; created_at: string }>
> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("newsletter")
      .select("*")
      .order("created_at", { ascending: false });
    return data ?? [];
  }
  return queryAll("SELECT * FROM newsletter ORDER BY created_at DESC");
}

export async function adminListAds(): Promise<AdvertisementItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("advertisements")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []).map(mapAdRow);
  }
  const rows = await queryAll("SELECT * FROM advertisements ORDER BY created_at DESC");
  return rows.map(mapAdRow);
}

export async function adminUpsertAd(
  adminId: string,
  payload: {
    id?: string;
    title: string;
    subtitle?: string;
    sponsor_name: string;
    target_url: string;
    placement: AdvertisementItem["placement"];
    status: AdvertisementItem["status"];
  }
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    if (payload.id) {
      await supabase
        .from("advertisements")
        .update({
          title: payload.title,
          subtitle: payload.subtitle ?? "",
          sponsor_name: payload.sponsor_name,
          target_url: payload.target_url,
          placement: payload.placement,
          status: payload.status,
        })
        .eq("id", payload.id);
    } else {
      await supabase.from("advertisements").insert({
        title: payload.title,
        subtitle: payload.subtitle ?? "",
        sponsor_name: payload.sponsor_name,
        target_url: payload.target_url,
        placement: payload.placement,
        status: payload.status,
      });
    }
  } else if (payload.id) {
    await executeSql(
      "UPDATE advertisements SET title = ?, subtitle = ?, sponsor_name = ?, target_url = ?, placement = ?, status = ? WHERE id = ?",
      [
        payload.title,
        payload.subtitle ?? "",
        payload.sponsor_name,
        payload.target_url,
        payload.placement,
        payload.status,
        payload.id,
      ]
    );
  } else {
    await executeSql(
      "INSERT INTO advertisements (id, title, subtitle, sponsor_name, target_url, placement, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        crypto.randomUUID(),
        payload.title,
        payload.subtitle ?? "",
        payload.sponsor_name,
        payload.target_url,
        payload.placement,
        payload.status,
        new Date().toISOString(),
      ]
    );
  }
  await recordAuditLog({
    adminId,
    action: payload.id ? "update_ad" : "create_ad",
    targetType: "advertisement",
    targetId: payload.id ?? payload.sponsor_name,
  });
}

export async function adminGetAnalyticsSummary() {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("tool_analytics")
      .select("event_type, metadata, created_at, tool_id, tools(name, slug)")
      .order("created_at", { ascending: false })
      .limit(500);

    const searchCounts = new Map<string, number>();
    const toolClicks = new Map<string, { name: string; slug: string; count: number }>();

    for (const row of data ?? []) {
      if (row.event_type === "search") {
        const q = String((row.metadata as { query?: string } | null)?.query ?? "").trim();
        if (q) searchCounts.set(q, (searchCounts.get(q) ?? 0) + 1);
      }
      if (row.event_type === "outbound_click" && row.tool_id) {
        const t = row.tools as { name?: string; slug?: string } | null;
        const cur = toolClicks.get(row.tool_id) ?? {
          name: t?.name ?? "Tool",
          slug: t?.slug ?? "",
          count: 0,
        };
        cur.count += 1;
        toolClicks.set(row.tool_id, cur);
      }
    }

    return {
      topSearches: [...searchCounts.entries()]
        .map(([query, count]) => ({ query, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      topOutboundTools: [...toolClicks.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    };
  }

  const searchRows = await queryAll<{ metadata: string }>(
    "SELECT metadata FROM tool_analytics WHERE event_type = 'search' ORDER BY created_at DESC LIMIT 250"
  );
  const searchCounts = new Map<string, number>();
  for (const r of searchRows) {
    try {
      const parsed = JSON.parse(r.metadata) as { query?: string };
      const q = (parsed.query ?? "").trim();
      if (q) searchCounts.set(q, (searchCounts.get(q) ?? 0) + 1);
    } catch {
      // ignore invalid json
    }
  }

  const clickRows = await queryAll<{ name: string; slug: string; cnt: number }>(
    `SELECT t.name, t.slug, COUNT(*) AS cnt
     FROM tool_analytics a
     JOIN tools t ON t.id = a.tool_id
     WHERE a.event_type = 'outbound_click'
     GROUP BY a.tool_id
     ORDER BY cnt DESC LIMIT 10`
  );

  return {
    topSearches: [...searchCounts.entries()]
      .map(([query, count]) => ({ query, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    topOutboundTools: clickRows.map((r) => ({
      name: r.name,
      slug: r.slug,
      count: Number(r.cnt),
    })),
  };
}

export async function getSiteSettings(): Promise<Record<string, unknown>> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "general")
      .maybeSingle();
    return (data?.value as Record<string, unknown>) ?? {};
  }
  const row = await queryOne<{ value: string }>(
    "SELECT value FROM site_settings WHERE key = 'general'"
  );
  if (!row) return {};
  try {
    return JSON.parse(row.value) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function adminSaveSettings(
  adminId: string,
  settings: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    await supabase
      .from("site_settings")
      .upsert({ key: "general", value: settings, updated_at: now });
  } else {
    await executeSql(
      "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('general', ?, ?)",
      [JSON.stringify(settings), now]
    );
  }
  await recordAuditLog({
    adminId,
    action: "update_settings",
    targetType: "site_settings",
    targetId: "general",
  });
}

export async function adminListAuditLogs(): Promise<
  Array<{
    id: string;
    admin_id: string | null;
    action: string;
    target_type: string;
    target_id: string;
    created_at: string;
  }>
> {
  if (isSupabaseConfigured()) {
    const supabase = await getAdminSupabase();
    const { data } = await supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  }
  return queryAll(
    "SELECT id, admin_id, action, target_type, target_id, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 50"
  );
}
