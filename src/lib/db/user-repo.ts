import crypto from "crypto";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { executeSql, queryAll, queryOne } from "@/lib/db/local-db";
import { listTools } from "@/lib/db/catalog-repo";
import {
  mapAIRequestRow,
  mapCollectionRow,
  mapNotificationRow,
  mapReviewRow,
  mapSubmissionRow,
} from "@/lib/db/mappers";
import { normalizeUrl } from "@/lib/utils";
import type {
  AIRequestItem,
  Collection,
  NotificationItem,
  PricingModel,
  Review,
  Submission,
  Tool,
} from "@/types/database";

async function getSupabaseWriter() {
  if (isServiceRoleConfigured()) {
    return createSupabaseAdminClient();
  }
  return createSupabaseServerClient();
}

export async function getUserFavoriteIds(userId: string): Promise<string[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data } = await supabase
      .from("favorites")
      .select("tool_id")
      .eq("user_id", userId);
    return (data ?? []).map((r) => r.tool_id);
  }
  const rows = await queryAll<{ tool_id: string }>(
    "SELECT tool_id FROM favorites WHERE user_id = ?",
    [userId]
  );
  return rows.map((r) => r.tool_id);
}

export async function getUserFavoriteTools(userId: string): Promise<Tool[]> {
  const favIds = new Set(await getUserFavoriteIds(userId));
  if (favIds.size === 0) return [];
  const { tools } = await listTools({ limit: 100 });
  return tools.filter((t) => favIds.has(t.id));
}

export async function toggleFavorite(
  userId: string,
  toolId: string
): Promise<{ saved: boolean }> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data: existing } = await supabase
      .from("favorites")
      .select("id")
      .eq("user_id", userId)
      .eq("tool_id", toolId)
      .maybeSingle();

    if (existing) {
      await supabase.from("favorites").delete().eq("id", existing.id);
      return { saved: false };
    }
    await supabase.from("favorites").insert({ user_id: userId, tool_id: toolId });
    await supabase.from("tool_analytics").insert({
      tool_id: toolId,
      event_type: "save",
      metadata: { userId },
    });
    return { saved: true };
  }

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM favorites WHERE user_id = ? AND tool_id = ?",
    [userId, toolId]
  );
  if (existing) {
    await executeSql("DELETE FROM favorites WHERE id = ?", [existing.id]);
    return { saved: false };
  }
  const now = new Date().toISOString();
  await executeSql(
    "INSERT INTO favorites (id, user_id, tool_id, created_at) VALUES (?, ?, ?, ?)",
    [crypto.randomUUID(), userId, toolId, now]
  );
  await executeSql(
    "INSERT INTO tool_analytics (id, tool_id, event_type, metadata, created_at) VALUES (?, ?, 'save', ?, ?)",
    [crypto.randomUUID(), toolId, JSON.stringify({ userId }), now]
  );
  return { saved: true };
}

export async function listUserCollections(userId: string): Promise<Collection[]> {
  const { tools: allTools } = await listTools({ limit: 100 });
  const toolMap = new Map(allTools.map((t) => [t.id, t]));

  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data: cols } = await supabase
      .from("collections")
      .select("*, collection_items(tool_id)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    return (cols ?? []).map((c) => {
      const items = Array.isArray(c.collection_items) ? c.collection_items : [];
      const tools = items
        .map((i: { tool_id: string }) => toolMap.get(i.tool_id))
        .filter(Boolean) as Tool[];
      return {
        ...mapCollectionRow({ ...c, item_count: tools.length }),
        tools,
      };
    });
  }

  const cols = await queryAll(
    `SELECT c.*, (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.id) AS item_count
     FROM collections c WHERE c.user_id = ? ORDER BY c.created_at DESC`,
    [userId]
  );
  const items = await queryAll<{ collection_id: string; tool_id: string }>(
    `SELECT ci.collection_id, ci.tool_id
     FROM collection_items ci
     JOIN collections c ON c.id = ci.collection_id
     WHERE c.user_id = ?`,
    [userId]
  );
  const byCol = new Map<string, Tool[]>();
  for (const item of items) {
    const t = toolMap.get(item.tool_id);
    if (!t) continue;
    const arr = byCol.get(item.collection_id) ?? [];
    arr.push(t);
    byCol.set(item.collection_id, arr);
  }

  return cols.map((c) => {
    const mapped = mapCollectionRow(c);
    return { ...mapped, tools: byCol.get(mapped.id) ?? [] };
  });
}

export async function createCollection(
  userId: string,
  params: { name: string; description?: string; is_public?: boolean }
): Promise<Collection> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data, error } = await supabase
      .from("collections")
      .insert({
        user_id: userId,
        name: params.name.trim(),
        description: (params.description ?? "").trim(),
        is_public: Boolean(params.is_public),
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to create collection.");
    return { ...mapCollectionRow({ ...data, item_count: 0 }), tools: [] };
  }

  const id = crypto.randomUUID();
  await executeSql(
    "INSERT INTO collections (id, user_id, name, description, is_public, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [id, userId, params.name.trim(), (params.description ?? "").trim(), params.is_public ? 1 : 0, now]
  );
  return {
    id,
    user_id: userId,
    name: params.name.trim(),
    description: (params.description ?? "").trim(),
    is_public: Boolean(params.is_public),
    created_at: now,
    item_count: 0,
    tools: [],
  };
}

export async function deleteCollection(userId: string, collectionId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    await supabase
      .from("collections")
      .delete()
      .eq("id", collectionId)
      .eq("user_id", userId);
    return;
  }
  await executeSql("DELETE FROM collections WHERE id = ? AND user_id = ?", [
    collectionId,
    userId,
  ]);
}

export async function toggleCollectionTool(
  userId: string,
  collectionId: string,
  toolId: string
): Promise<{ added: boolean }> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data: col } = await supabase
      .from("collections")
      .select("id")
      .eq("id", collectionId)
      .eq("user_id", userId)
      .single();
    if (!col) throw new Error("Collection not found.");

    const { data: existing } = await supabase
      .from("collection_items")
      .select("tool_id")
      .eq("collection_id", collectionId)
      .eq("tool_id", toolId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("collection_items")
        .delete()
        .eq("collection_id", collectionId)
        .eq("tool_id", toolId);
      return { added: false };
    }
    await supabase
      .from("collection_items")
      .insert({ collection_id: collectionId, tool_id: toolId });
    return { added: true };
  }

  const col = await queryOne(
    "SELECT id FROM collections WHERE id = ? AND user_id = ?",
    [collectionId, userId]
  );
  if (!col) throw new Error("Collection not found.");

  const existing = await queryOne(
    "SELECT tool_id FROM collection_items WHERE collection_id = ? AND tool_id = ?",
    [collectionId, toolId]
  );
  if (existing) {
    await executeSql(
      "DELETE FROM collection_items WHERE collection_id = ? AND tool_id = ?",
      [collectionId, toolId]
    );
    return { added: false };
  }
  await executeSql(
    "INSERT INTO collection_items (collection_id, tool_id, added_at) VALUES (?, ?, ?)",
    [collectionId, toolId, new Date().toISOString()]
  );
  return { added: true };
}

export async function upsertReview(params: {
  userId: string;
  toolId: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data, error } = await supabase
      .from("reviews")
      .upsert(
        {
          user_id: params.userId,
          tool_id: params.toolId,
          rating: params.rating,
          comment: params.comment.trim(),
          status: "published",
        },
        { onConflict: "user_id,tool_id" }
      )
      .select("*, profiles(name, avatar_url)")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to save review.");
    return mapReviewRow({
      ...data,
      user_name: (data.profiles as { name?: string } | null)?.name,
      user_avatar: (data.profiles as { avatar_url?: string | null } | null)?.avatar_url,
    });
  }

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM reviews WHERE user_id = ? AND tool_id = ?",
    [params.userId, params.toolId]
  );
  if (existing) {
    await executeSql(
      "UPDATE reviews SET rating = ?, comment = ?, status = 'published' WHERE id = ?",
      [params.rating, params.comment.trim(), existing.id]
    );
    const row = await queryOne(
      "SELECT r.*, p.name AS user_name, p.avatar_url AS user_avatar FROM reviews r JOIN profiles p ON p.id = r.user_id WHERE r.id = ?",
      [existing.id]
    );
    return mapReviewRow(row!);
  }

  const id = crypto.randomUUID();
  await executeSql(
    "INSERT INTO reviews (id, user_id, tool_id, rating, comment, status, created_at) VALUES (?, ?, ?, ?, ?, 'published', ?)",
    [id, params.userId, params.toolId, params.rating, params.comment.trim(), now]
  );
  const row = await queryOne(
    "SELECT r.*, p.name AS user_name, p.avatar_url AS user_avatar FROM reviews r JOIN profiles p ON p.id = r.user_id WHERE r.id = ?",
    [id]
  );
  return mapReviewRow(row!);
}

export async function listUserReviews(userId: string): Promise<Review[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data } = await supabase
      .from("reviews")
      .select("*, tools(name, slug)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return (data ?? []).map((r) =>
      mapReviewRow({
        ...r,
        tool_name: (r.tools as { name?: string } | null)?.name,
        tool_slug: (r.tools as { slug?: string } | null)?.slug,
      })
    );
  }
  const rows = await queryAll(
    `SELECT r.*, t.name AS tool_name, t.slug AS tool_slug
     FROM reviews r JOIN tools t ON t.id = r.tool_id
     WHERE r.user_id = ? ORDER BY r.created_at DESC`,
    [userId]
  );
  return rows.map(mapReviewRow);
}

export async function createSubmission(params: {
  userId: string | null;
  submitter_email: string;
  tool_name: string;
  website_url: string;
  logo_url?: string | null;
  description: string;
  category_id: string;
  pricing_model: PricingModel;
  features: string[];
  platforms: string[];
  tags: string[];
  package_tier?: "standard" | "featured" | "sponsored";
}): Promise<Submission> {
  const normalized = normalizeUrl(params.website_url);
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const [{ data: tools }, { data: pendingSubs }] = await Promise.all([
      supabase.from("tools").select("website_url"),
      supabase
        .from("submissions")
        .select("website_url")
        .eq("status", "pending"),
    ]);

    const duplicate =
      (tools ?? []).some((t) => normalizeUrl(t.website_url) === normalized) ||
      (pendingSubs ?? []).some((s) => normalizeUrl(s.website_url) === normalized);
    if (duplicate) {
      throw new Error("A tool with this website URL already exists or is pending review.");
    }

    const { data, error } = await supabase
      .from("submissions")
      .insert({
        user_id: params.userId,
        submitter_email: params.submitter_email.trim().toLowerCase(),
        tool_name: params.tool_name.trim(),
        website_url: params.website_url.trim(),
        logo_url: params.logo_url || null,
        description: params.description.trim(),
        category_id: params.category_id,
        pricing_model: params.pricing_model,
        features: params.features,
        platforms: params.platforms,
        tags: params.tags,
        package_tier: params.package_tier ?? "standard",
        status: "pending",
      })
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed to store submission.");

    const { data: admins } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "admin");
    if (admins?.length) {
      await supabase.from("notifications").insert(
        admins.map((a) => ({
          user_id: a.id,
          title: "New AI Tool Submission",
          message: `${params.tool_name.trim()} was submitted for moderation.`,
          link: "/admin",
        }))
      );
    }

    return mapSubmissionRow(data);
  }

  // Local SQLite duplicate check
  const existingTools = await queryAll<{ website_url: string }>(
    "SELECT website_url FROM tools"
  );
  const existingSubs = await queryAll<{ website_url: string }>(
    "SELECT website_url FROM submissions WHERE status = 'pending'"
  );
  const duplicate =
    existingTools.some((t) => normalizeUrl(t.website_url) === normalized) ||
    existingSubs.some((s) => normalizeUrl(s.website_url) === normalized);
  if (duplicate) {
    throw new Error("A tool with this website URL already exists or is pending review.");
  }

  const id = crypto.randomUUID();
  await executeSql(
    `INSERT INTO submissions (
      id, user_id, submitter_email, tool_name, website_url, logo_url,
      description, category_id, pricing_model, features, platforms, tags,
      package_tier, status, admin_notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?)`,
    [
      id,
      params.userId,
      params.submitter_email.trim().toLowerCase(),
      params.tool_name.trim(),
      params.website_url.trim(),
      params.logo_url || null,
      params.description.trim(),
      params.category_id,
      params.pricing_model,
      JSON.stringify(params.features),
      JSON.stringify(params.platforms),
      JSON.stringify(params.tags),
      params.package_tier ?? "standard",
      now,
    ]
  );

  // Notify admins
  const admins = await queryAll<{ id: string }>(
    "SELECT id FROM profiles WHERE role = 'admin'"
  );
  for (const admin of admins) {
    await executeSql(
      "INSERT INTO notifications (id, user_id, title, message, link, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
      [
        crypto.randomUUID(),
        admin.id,
        "New AI Tool Submission",
        `${params.tool_name.trim()} was submitted for moderation.`,
        "/admin",
        now,
      ]
    );
  }

  const created = await queryOne("SELECT * FROM submissions WHERE id = ?", [id]);
  return mapSubmissionRow(created!);
}

export async function listUserSubmissions(userId: string): Promise<Submission[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data } = await supabase
      .from("submissions")
      .select("*, categories(name)")
      .eq("user_id", userId)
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
     WHERE s.user_id = ? ORDER BY s.created_at DESC`,
    [userId]
  );
  return rows.map(mapSubmissionRow);
}

export async function createReport(params: {
  userId: string | null;
  toolId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { error } = await supabase.from("reports").insert({
      user_id: params.userId,
      tool_id: params.toolId,
      reason: params.reason.trim(),
      details: (params.details ?? "").trim(),
      status: "open",
    });
    if (error) throw new Error(error.message);
    return;
  }
  await executeSql(
    "INSERT INTO reports (id, user_id, tool_id, reason, details, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)",
    [
      crypto.randomUUID(),
      params.userId,
      params.toolId,
      params.reason.trim(),
      (params.details ?? "").trim(),
      new Date().toISOString(),
    ]
  );
}

export async function subscribeNewsletter(emailInput: string): Promise<{
  alreadySubscribed: boolean;
}> {
  const email = emailInput.trim().toLowerCase();
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data: existing } = await supabase
      .from("newsletter")
      .select("id, status")
      .eq("email", email)
      .maybeSingle();

    if (existing) {
      if (existing.status === "unsubscribed") {
        await supabase
          .from("newsletter")
          .update({ status: "active" })
          .eq("id", existing.id);
        return { alreadySubscribed: false };
      }
      return { alreadySubscribed: true };
    }
    const { error } = await supabase
      .from("newsletter")
      .insert({ email, status: "active" });
    if (error) throw new Error(error.message);
    return { alreadySubscribed: false };
  }

  const existing = await queryOne<{ id: string; status: string }>(
    "SELECT id, status FROM newsletter WHERE LOWER(email) = ?",
    [email]
  );
  if (existing) {
    if (existing.status === "unsubscribed") {
      await executeSql("UPDATE newsletter SET status = 'active' WHERE id = ?", [
        existing.id,
      ]);
      return { alreadySubscribed: false };
    }
    return { alreadySubscribed: true };
  }

  await executeSql(
    "INSERT INTO newsletter (id, email, status, created_at) VALUES (?, ?, 'active', ?)",
    [crypto.randomUUID(), email, new Date().toISOString()]
  );
  return { alreadySubscribed: false };
}

export async function trackAnalyticsEvent(params: {
  toolId?: string | null;
  eventType: "page_view" | "tool_view" | "outbound_click" | "search" | "save";
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await getSupabaseWriter();
      await supabase.from("tool_analytics").insert({
        tool_id: params.toolId || null,
        event_type: params.eventType,
        metadata: params.metadata ?? {},
      });
      return;
    }
    await executeSql(
      "INSERT INTO tool_analytics (id, tool_id, event_type, metadata, created_at) VALUES (?, ?, ?, ?, ?)",
      [
        crypto.randomUUID(),
        params.toolId || null,
        params.eventType,
        JSON.stringify(params.metadata ?? {}),
        new Date().toISOString(),
      ]
    );
  } catch {
    // Non-blocking analytics
  }
}

export async function listUserNotifications(
  userId: string
): Promise<NotificationItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25);
    return (data ?? []).map(mapNotificationRow);
  }
  const rows = await queryAll(
    "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25",
    [userId]
  );
  return rows.map(mapNotificationRow);
}

export async function markNotificationsRead(userId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId);
    return;
  }
  await executeSql("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [
    userId,
  ]);
}

export async function listAIRequests(): Promise<AIRequestItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data } = await supabase
      .from("ai_requests")
      .select("*, profiles(name), categories(name)")
      .order("upvotes", { ascending: false })
      .order("created_at", { ascending: false });
    return (data ?? []).map((r) =>
      mapAIRequestRow({
        ...r,
        user_name: (r.profiles as { name?: string } | null)?.name,
        category_name: (r.categories as { name?: string } | null)?.name,
      })
    );
  }
  const rows = await queryAll(
    `SELECT ar.*, p.name AS user_name, c.name AS category_name
     FROM ai_requests ar
     LEFT JOIN profiles p ON p.id = ar.user_id
     LEFT JOIN categories c ON c.id = ar.category_id
     ORDER BY ar.upvotes DESC, ar.created_at DESC`
  );
  return rows.map(mapAIRequestRow);
}

export async function createAIRequest(params: {
  userId: string | null;
  title: string;
  description: string;
  categoryId?: string | null;
}): Promise<AIRequestItem> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data, error } = await supabase
      .from("ai_requests")
      .insert({
        user_id: params.userId,
        title: params.title.trim(),
        description: params.description.trim(),
        category_id: params.categoryId || null,
        upvotes: 1,
        status: "open",
      })
      .select("*, profiles(name), categories(name)")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to post AI request.");
    return mapAIRequestRow({
      ...data,
      user_name: (data.profiles as { name?: string } | null)?.name,
      category_name: (data.categories as { name?: string } | null)?.name,
    });
  }

  const id = crypto.randomUUID();
  await executeSql(
    "INSERT INTO ai_requests (id, user_id, title, description, category_id, upvotes, status, created_at) VALUES (?, ?, ?, ?, ?, 1, 'open', ?)",
    [id, params.userId, params.title.trim(), params.description.trim(), params.categoryId || null, now]
  );
  const row = await queryOne(
    `SELECT ar.*, p.name AS user_name, c.name AS category_name
     FROM ai_requests ar
     LEFT JOIN profiles p ON p.id = ar.user_id
     LEFT JOIN categories c ON c.id = ar.category_id
     WHERE ar.id = ?`,
    [id]
  );
  return mapAIRequestRow(row!);
}

export async function upvoteAIRequest(id: string): Promise<{ upvotes: number }> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { data: current } = await supabase
      .from("ai_requests")
      .select("upvotes")
      .eq("id", id)
      .single();
    if (!current) throw new Error("Request not found.");
    const next = Number(current.upvotes) + 1;
    await supabase.from("ai_requests").update({ upvotes: next }).eq("id", id);
    return { upvotes: next };
  }
  const current = await queryOne<{ upvotes: number }>(
    "SELECT upvotes FROM ai_requests WHERE id = ?",
    [id]
  );
  if (!current) throw new Error("Request not found.");
  const next = Number(current.upvotes) + 1;
  await executeSql("UPDATE ai_requests SET upvotes = ? WHERE id = ?", [next, id]);
  return { upvotes: next };
}

export async function createContactMessage(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const { error } = await supabase.from("contact_messages").insert({
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      subject: params.subject.trim(),
      message: params.message.trim(),
      status: "new",
    });
    if (error) throw new Error(error.message);
    return;
  }
  await executeSql(
    "INSERT INTO contact_messages (id, name, email, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, 'new', ?)",
    [
      crypto.randomUUID(),
      params.name.trim(),
      params.email.trim().toLowerCase(),
      params.subject.trim(),
      params.message.trim(),
      new Date().toISOString(),
    ]
  );
}

export async function updateUserProfile(
  userId: string,
  params: {
    name?: string;
    bio?: string;
    avatar_url?: string | null;
    followed_categories?: string[];
  }
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseWriter();
    const updates: Record<string, unknown> = {};
    if (params.name !== undefined) updates.name = params.name.trim();
    if (params.bio !== undefined) updates.bio = params.bio.trim();
    if (params.avatar_url !== undefined) updates.avatar_url = params.avatar_url;
    if (params.followed_categories !== undefined) {
      updates.followed_categories = params.followed_categories;
    }
    const { error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", userId);
    if (error) throw new Error(error.message);
    return;
  }

  const row = await queryOne<Record<string, unknown>>(
    "SELECT * FROM profiles WHERE id = ?",
    [userId]
  );
  if (!row) throw new Error("Profile not found.");

  await executeSql(
    "UPDATE profiles SET name = ?, bio = ?, avatar_url = ?, followed_categories = ? WHERE id = ?",
    [
      params.name !== undefined ? params.name.trim() : String(row.name),
      params.bio !== undefined ? params.bio.trim() : String(row.bio ?? ""),
      params.avatar_url !== undefined ? params.avatar_url : (row.avatar_url as string | null),
      params.followed_categories !== undefined
        ? JSON.stringify(params.followed_categories)
        : String(row.followed_categories ?? "[]"),
      userId,
    ]
  );
}
