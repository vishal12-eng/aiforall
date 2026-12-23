import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { queryAll, queryOne } from "@/lib/db/local-db";
import {
  mapAdRow,
  mapCategoryRow,
  mapGuideRow,
  mapReviewRow,
  mapTaskRow,
  mapToolRow,
} from "@/lib/db/mappers";
import type {
  AdvertisementItem,
  Category,
  DailyUpdateItem,
  GuideItem,
  PlatformStats,
  Review,
  TaskItem,
  Tool,
  ToolQueryOptions,
} from "@/types/database";

const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  "ai-coding": "ai-coding-assistants",
  "ai-voice": "ai-voice-generation",
  "ai-presentations": "ai-presentation-makers",
  "ai-music": "ai-music-generation",
  "ai-data-analytics": "ai-data-analysis",
  "ai-gaming": "ai-game-development",
  "ai-resume": "ai-resume-builders",
  "ai-career": "ai-career-tools",
  "ai-transcription": "speech-to-text",
  "ai-development": "ai-app-builders",
};

export function resolveCategorySlug(slug: string): string {
  return CATEGORY_SLUG_ALIASES[slug] ?? slug;
}

const LOCAL_TOOL_SELECT = `
  SELECT
    t.*,
    c.name AS category_name,
    c.slug AS category_slug,
    (SELECT COUNT(*) FROM favorites f WHERE f.tool_id = t.id) AS save_count,
    (SELECT COUNT(*) FROM reviews r WHERE r.tool_id = t.id AND r.status = 'published') AS review_count,
    (SELECT AVG(CAST(r.rating AS REAL)) FROM reviews r WHERE r.tool_id = t.id AND r.status = 'published') AS average_rating,
    (SELECT COUNT(*) FROM tool_analytics a WHERE a.tool_id = t.id AND a.event_type = 'outbound_click') AS click_count,
    (SELECT COUNT(*) FROM tool_analytics a WHERE a.tool_id = t.id AND a.event_type = 'tool_view') AS view_count
  FROM tools t
  JOIN categories c ON c.id = t.category_id
`;

async function getSupabaseReader() {
  if (isServiceRoleConfigured()) {
    return createSupabaseAdminClient();
  }
  return createSupabaseServerClient();
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const [toolsRes, catsRes, tasksRes, recentRes] = await Promise.all([
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("is_active", true),
      supabase.from("categories").select("id", { count: "exact", head: true }),
      supabase.from("tasks").select("id", { count: "exact", head: true }),
      supabase
        .from("tools")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("is_active", true)
        .gte("published_at", thirtyDaysAgo),
    ]);

    return {
      totalTools: toolsRes.count ?? 0,
      totalCategories: catsRes.count ?? 0,
      totalTasks: tasksRes.count ?? 0,
      recentlyAddedTools: recentRes.count ?? 0,
    };
  }

  const row = await queryOne<Record<string, number>>(
    `
    SELECT
      (SELECT COUNT(*) FROM tools WHERE status = 'published' AND is_active = 1) AS totalTools,
      (SELECT COUNT(*) FROM categories) AS totalCategories,
      (SELECT COUNT(*) FROM tasks) AS totalTasks,
      (SELECT COUNT(*) FROM tools WHERE status = 'published' AND is_active = 1 AND published_at >= ?) AS recentlyAddedTools
  `,
    [thirtyDaysAgo]
  );

  return {
    totalTools: Number(row?.totalTools ?? 0),
    totalCategories: Number(row?.totalCategories ?? 0),
    totalTasks: Number(row?.totalTasks ?? 0),
    recentlyAddedTools: Number(row?.recentlyAddedTools ?? 0),
  };
}

export async function listCategories(): Promise<Category[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const [{ data: categories }, { data: tools }] = await Promise.all([
      supabase.from("categories").select("*").order("name"),
      supabase
        .from("tools")
        .select("category_id")
        .eq("status", "published")
        .eq("is_active", true),
    ]);
    const counts = new Map<string, number>();
    for (const t of tools ?? []) {
      counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1);
    }
    return (categories ?? []).map((c) =>
      mapCategoryRow({ ...c, tool_count: counts.get(c.id) ?? 0 })
    );
  }

  const rows = await queryAll(`
    SELECT c.*,
      (SELECT COUNT(*) FROM tools t WHERE t.category_id = c.id AND t.status = 'published' AND t.is_active = 1) AS tool_count
    FROM categories c
    ORDER BY c.name ASC
  `);
  return rows.map(mapCategoryRow);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const canonicalSlug = resolveCategorySlug(slug);
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("slug", canonicalSlug)
      .single();
    if (!data) return null;
    const { count } = await supabase
      .from("tools")
      .select("id", { count: "exact", head: true })
      .eq("category_id", data.id)
      .eq("status", "published")
      .eq("is_active", true);
    return mapCategoryRow({ ...data, tool_count: count ?? 0 });
  }

  const row = await queryOne(
    `SELECT c.*,
      (SELECT COUNT(*) FROM tools t WHERE t.category_id = c.id AND t.status = 'published' AND t.is_active = 1) AS tool_count
     FROM categories c WHERE c.slug = ?`,
    [canonicalSlug]
  );
  return row ? mapCategoryRow(row) : null;
}

export async function listTasks(options?: {
  popularOnly?: boolean;
  search?: string;
}): Promise<TaskItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    let query = supabase
      .from("tasks")
      .select("*, categories(name, slug), tool_tasks(tool_id)")
      .order("is_popular", { ascending: false })
      .order("name");
    if (options?.popularOnly) query = query.eq("is_popular", true);
    if (options?.search) query = query.ilike("name", `%${options.search}%`);
    const { data } = await query;
    return (data ?? []).map((row) =>
      mapTaskRow({
        ...row,
        category_name: (row.categories as { name?: string } | null)?.name,
        category_slug: (row.categories as { slug?: string } | null)?.slug,
        tool_count: Array.isArray(row.tool_tasks) ? row.tool_tasks.length : 0,
      })
    );
  }

  const clauses: string[] = ["1=1"];
  const params: (string | number)[] = [];
  if (options?.popularOnly) {
    clauses.push("tk.is_popular = 1");
  }
  if (options?.search?.trim()) {
    const q = `%${options.search.trim().toLowerCase()}%`;
    clauses.push("(LOWER(tk.name) LIKE ? OR LOWER(tk.description) LIKE ?)");
    params.push(q, q);
  }
  const rows = await queryAll(
    `SELECT tk.*, c.name AS category_name, c.slug AS category_slug,
      (SELECT COUNT(*) FROM tool_tasks tt JOIN tools tl ON tl.id = tt.tool_id WHERE tt.task_id = tk.id AND tl.status = 'published' AND tl.is_active = 1) AS tool_count
     FROM tasks tk
     LEFT JOIN categories c ON c.id = tk.category_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY tk.is_popular DESC, tk.name ASC`,
    params
  );
  return rows.map(mapTaskRow);
}

export async function getTaskBySlug(slug: string): Promise<{
  task: TaskItem | null;
  tools: Tool[];
}> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const { data: taskRow } = await supabase
      .from("tasks")
      .select("*, categories(name, slug)")
      .eq("slug", slug)
      .single();
    if (!taskRow) return { task: null, tools: [] };

    const { data: mappings } = await supabase
      .from("tool_tasks")
      .select("relevance_score, tool_id")
      .eq("task_id", taskRow.id)
      .order("relevance_score", { ascending: false });

    const scoreMap = new Map<string, number>();
    for (const m of mappings ?? []) {
      scoreMap.set(m.tool_id, m.relevance_score);
    }

    const toolIds = [...scoreMap.keys()];
    let tools: Tool[] = [];
    if (toolIds.length > 0) {
      const result = await listTools({ limit: 500 });
      tools = result.tools
        .filter((t) => scoreMap.has(t.id))
        .map((t) => ({ ...t, relevance_score: scoreMap.get(t.id) }))
        .sort((a, b) => (b.relevance_score ?? 0) - (a.relevance_score ?? 0));
    }

    return {
      task: mapTaskRow({
        ...taskRow,
        category_name: (taskRow.categories as { name?: string } | null)?.name,
        category_slug: (taskRow.categories as { slug?: string } | null)?.slug,
        tool_count: tools.length,
      }),
      tools,
    };
  }

  const taskRow = await queryOne(
    `SELECT tk.*, c.name AS category_name, c.slug AS category_slug
     FROM tasks tk LEFT JOIN categories c ON c.id = tk.category_id
     WHERE tk.slug = ?`,
    [slug]
  );
  if (!taskRow) return { task: null, tools: [] };

  const toolRows = await queryAll(
    `SELECT
      t.*, c.name AS category_name, c.slug AS category_slug, tt.relevance_score,
      (SELECT COUNT(*) FROM favorites f WHERE f.tool_id = t.id) AS save_count,
      (SELECT COUNT(*) FROM reviews r WHERE r.tool_id = t.id AND r.status = 'published') AS review_count,
      (SELECT AVG(CAST(r.rating AS REAL)) FROM reviews r WHERE r.tool_id = t.id AND r.status = 'published') AS average_rating,
      (SELECT COUNT(*) FROM tool_analytics a WHERE a.tool_id = t.id AND a.event_type = 'outbound_click') AS click_count,
      (SELECT COUNT(*) FROM tool_analytics a WHERE a.tool_id = t.id AND a.event_type = 'tool_view') AS view_count
     FROM tool_tasks tt
     JOIN tools t ON t.id = tt.tool_id
     JOIN categories c ON c.id = t.category_id
     WHERE tt.task_id = ? AND t.status = 'published' AND t.is_active = 1
     ORDER BY tt.relevance_score DESC`,
    [String(taskRow.id)]
  );

  const tools = toolRows.map(mapToolRow);
  return {
    task: mapTaskRow({ ...taskRow, tool_count: tools.length }),
    tools,
  };
}

function matchesPlatform(toolPlatforms: string[], selected: string): boolean {
  const target = selected.toLowerCase();
  const normalized = toolPlatforms.map((p) => p.toLowerCase());
  if (normalized.includes(target)) return true;
  if (target === "web" && normalized.includes("web app")) return true;
  if (
    ["windows", "mac", "linux"].includes(target) &&
    normalized.includes("desktop")
  ) {
    return true;
  }
  return false;
}

function getToolEffectiveTimestamp(tool: Pick<Tool, "published_at" | "launch_date">): number {
  const pubMs = new Date(tool.published_at).getTime();
  const launchMs = tool.launch_date ? new Date(tool.launch_date).getTime() : 0;
  return Math.max(Number.isFinite(pubMs) ? pubMs : 0, Number.isFinite(launchMs) ? launchMs : 0);
}

function getWindowCutoffMs(windowType: "daily" | "weekly" | "monthly"): number {
  const days = windowType === "daily" ? 2 : windowType === "weekly" ? 7 : 30;
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

function filterAndSortTools(tools: Tool[], options: ToolQueryOptions): {
  tools: Tool[];
  total: number;
  page: number;
  totalPages: number;
} {
  let filtered = tools;

  if (!options.includeInactive) {
    filtered = filtered.filter((t) => t.is_active !== false);
  }

  if (options.status && options.status !== "all") {
    filtered = filtered.filter((t) => t.status === options.status);
  } else if (!options.status) {
    filtered = filtered.filter((t) => t.status === "published");
  }

  if (options.freeOnly) {
    filtered = filtered.filter(
      (t) => t.pricing_model === "Free" || t.pricing_model === "Open Source"
    );
  }

  if (options.openSourceOnly) {
    filtered = filtered.filter(
      (t) => t.is_open_source || t.pricing_model === "Open Source"
    );
  }

  if (options.verifiedOnly) {
    filtered = filtered.filter((t) => t.is_verified);
  }

  if (options.hasApiOnly) {
    filtered = filtered.filter(
      (t) => t.has_api || t.platforms.some((p) => p.toLowerCase() === "api")
    );
  }

  if (options.featured) {
    filtered = filtered.filter((t) => t.is_featured);
  }

  if (options.trending) {
    filtered = filtered.filter((t) => t.is_trending);
  }

  if (options.editorsChoice) {
    filtered = filtered.filter((t) => t.is_editors_choice);
  }

  if (options.launchWindow && options.launchWindow !== "all") {
    const cutoff = getWindowCutoffMs(options.launchWindow);
    filtered = filtered.filter((t) => getToolEffectiveTimestamp(t) >= cutoff);
  }

  if (options.letter) {
    const l = options.letter.trim().toUpperCase();
    if (l === "#") {
      filtered = filtered.filter((t) => !/^[A-Z]/i.test(t.name.trim()));
    } else if (/^[A-Z]$/.test(l)) {
      filtered = filtered.filter((t) => t.name.trim().toUpperCase().startsWith(l));
    }
  }

  if (options.category) {
    const slugs = options.category
      .split(",")
      .map((s) => resolveCategorySlug(s.trim().toLowerCase()))
      .filter(Boolean);
    if (slugs.length > 0) {
      filtered = filtered.filter(
        (t) =>
          (t.category_slug && slugs.includes(t.category_slug.toLowerCase())) ||
          t.secondary_categories.some((sc) => slugs.includes(sc.toLowerCase()))
      );
    }
  }

  if (options.pricing) {
    const pricings = options.pricing
      .split(",")
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (pricings.length > 0) {
      filtered = filtered.filter((t) =>
        pricings.includes(t.pricing_model.toLowerCase())
      );
    }
  }

  if (options.platform) {
    const platforms = options.platform
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (platforms.length > 0) {
      filtered = filtered.filter((t) =>
        platforms.some((plat) => matchesPlatform(t.platforms, plat))
      );
    }
  }

  if (options.search?.trim()) {
    const tokens = options.search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((tok) => tok.length > 1);
    if (tokens.length > 0) {
      filtered = filtered
        .map((tool) => {
          const haystack = [
            tool.name,
            tool.company_name,
            tool.short_description,
            tool.description,
            tool.category_name ?? "",
            ...tool.tags,
            ...tool.keywords,
            ...tool.features,
            ...tool.use_cases,
          ]
            .join(" ")
            .toLowerCase();

          let score = 0;
          for (const tok of tokens) {
            if (tool.name.toLowerCase().includes(tok)) score += 10;
            if (tool.company_name.toLowerCase().includes(tok)) score += 6;
            if ((tool.category_name ?? "").toLowerCase().includes(tok)) score += 5;
            if (tool.tags.some((tg) => tg.toLowerCase().includes(tok))) score += 4;
            if (tool.keywords.some((kw) => kw.toLowerCase().includes(tok))) score += 4;
            if (haystack.includes(tok)) score += 2;
          }
          return { tool, score };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.tool);
    }
  }

  const sort = options.sort ?? "newest";
  if (!options.search?.trim() || options.sort) {
    filtered = [...filtered].sort((a, b) => {
      switch (sort) {
        case "alphabetical":
          return a.name.localeCompare(b.name);
        case "alphabetical_desc":
          return b.name.localeCompare(a.name);
        case "most_saved":
          return (
            (b.save_count ?? 0) - (a.save_count ?? 0) ||
            new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
          );
        case "highest_rated":
          return (
            (b.average_rating ?? 0) - (a.average_rating ?? 0) ||
            (b.review_count ?? 0) - (a.review_count ?? 0)
          );
        case "trending":
        case "popular":
          return (
            (b.is_trending ? 1 : 0) - (a.is_trending ? 1 : 0) ||
            (b.click_count ?? 0) +
              (b.save_count ?? 0) * 2 -
              ((a.click_count ?? 0) + (a.save_count ?? 0) * 2) ||
            new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
          );
        case "newest":
        default:
          return (
            new Date(b.published_at).getTime() -
            new Date(a.published_at).getTime()
          );
      }
    });
  }

  const total = filtered.length;
  const limit = Math.max(1, Math.min(5000, options.limit ?? 24));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.max(1, Math.min(totalPages, options.page ?? 1));
  const offset = (page - 1) * limit;

  return {
    tools: filtered.slice(offset, offset + limit),
    total,
    page,
    totalPages,
  };
}

export async function listTools(options: ToolQueryOptions = {}): Promise<{
  tools: Tool[];
  total: number;
  page: number;
  totalPages: number;
}> {
  let rawTools: Tool[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const [{ data: toolRows }, { data: favs }, { data: reviews }, { data: analytics }] =
      await Promise.all([
        supabase
          .from("tools")
          .select("*, categories(name, slug)")
          .order("published_at", { ascending: false })
          .limit(5000),
        supabase.from("favorites").select("tool_id"),
        supabase
          .from("reviews")
          .select("tool_id, rating")
          .eq("status", "published"),
        supabase.from("tool_analytics").select("tool_id, event_type"),
      ]);

    const saveMap = new Map<string, number>();
    for (const f of favs ?? []) {
      saveMap.set(f.tool_id, (saveMap.get(f.tool_id) ?? 0) + 1);
    }

    const reviewMap = new Map<string, { sum: number; count: number }>();
    for (const r of reviews ?? []) {
      const cur = reviewMap.get(r.tool_id) ?? { sum: 0, count: 0 };
      reviewMap.set(r.tool_id, { sum: cur.sum + r.rating, count: cur.count + 1 });
    }

    const clickMap = new Map<string, number>();
    const viewMap = new Map<string, number>();
    for (const a of analytics ?? []) {
      if (!a.tool_id) continue;
      if (a.event_type === "outbound_click") {
        clickMap.set(a.tool_id, (clickMap.get(a.tool_id) ?? 0) + 1);
      } else if (a.event_type === "tool_view") {
        viewMap.set(a.tool_id, (viewMap.get(a.tool_id) ?? 0) + 1);
      }
    }

    rawTools = (toolRows ?? []).map((row) => {
      const rev = reviewMap.get(row.id);
      return mapToolRow({
        ...row,
        category_name: (row.categories as { name?: string } | null)?.name,
        category_slug: (row.categories as { slug?: string } | null)?.slug,
        save_count: saveMap.get(row.id) ?? 0,
        review_count: rev?.count ?? 0,
        average_rating: rev ? rev.sum / rev.count : null,
        click_count: clickMap.get(row.id) ?? 0,
        view_count: viewMap.get(row.id) ?? 0,
      });
    });
  } else {
    const [toolRows, favRows, revRows, clickRows, viewRows] = await Promise.all([
      queryAll(
        "SELECT t.*, c.name AS category_name, c.slug AS category_slug FROM tools t JOIN categories c ON c.id = t.category_id"
      ),
      queryAll<{ tool_id: string; cnt: number }>(
        "SELECT tool_id, COUNT(*) AS cnt FROM favorites GROUP BY tool_id"
      ),
      queryAll<{ tool_id: string; cnt: number; avg_r: number }>(
        "SELECT tool_id, COUNT(*) AS cnt, AVG(CAST(rating AS REAL)) AS avg_r FROM reviews WHERE status = 'published' GROUP BY tool_id"
      ),
      queryAll<{ tool_id: string; cnt: number }>(
        "SELECT tool_id, COUNT(*) AS cnt FROM tool_analytics WHERE event_type = 'outbound_click' AND tool_id IS NOT NULL GROUP BY tool_id"
      ),
      queryAll<{ tool_id: string; cnt: number }>(
        "SELECT tool_id, COUNT(*) AS cnt FROM tool_analytics WHERE event_type = 'tool_view' AND tool_id IS NOT NULL GROUP BY tool_id"
      ),
    ]);

    const saveMap = new Map(favRows.map((r) => [r.tool_id, Number(r.cnt)]));
    const revMap = new Map(
      revRows.map((r) => [
        r.tool_id,
        { count: Number(r.cnt), avg: Number(r.avg_r) },
      ])
    );
    const clickMap = new Map(clickRows.map((r) => [r.tool_id, Number(r.cnt)]));
    const viewMap = new Map(viewRows.map((r) => [r.tool_id, Number(r.cnt)]));

    rawTools = toolRows.map((row) => {
      const id = String(row.id);
      const rev = revMap.get(id);
      return mapToolRow({
        ...row,
        save_count: saveMap.get(id) ?? 0,
        review_count: rev?.count ?? 0,
        average_rating: rev ? rev.avg : null,
        click_count: clickMap.get(id) ?? 0,
        view_count: viewMap.get(id) ?? 0,
      });
    });
  }

  if (options.taskSlug) {
    const taskData = await getTaskBySlug(options.taskSlug);
    const ids = new Set(taskData.tools.map((t) => t.id));
    rawTools = rawTools.filter((t) => ids.has(t.id));
  }

  return filterAndSortTools(rawTools, options);
}

export async function getToolBySlug(slug: string): Promise<{
  tool: Tool | null;
  reviews: Review[];
  relatedTools: Tool[];
  alternatives: Tool[];
}> {
  if (isSupabaseConfigured()) {
    const { tools } = await listTools({ status: "all", includeInactive: true, limit: 5000 });
    const tool = tools.find((t) => t.slug === slug) ?? null;
    if (!tool) {
      return { tool: null, reviews: [], relatedTools: [], alternatives: [] };
    }

    const supabase = await getSupabaseReader();
    const { data: revRows } = await supabase
      .from("reviews")
      .select("*, profiles(name, avatar_url)")
      .eq("tool_id", tool.id)
      .eq("status", "published")
      .order("created_at", { ascending: false });

    const reviews = (revRows ?? []).map((r) =>
      mapReviewRow({
        ...r,
        user_name: (r.profiles as { name?: string } | null)?.name,
        user_avatar: (r.profiles as { avatar_url?: string | null } | null)?.avatar_url,
      })
    );

    const sameCategory = tools.filter(
      (t) =>
        t.status === "published" &&
        t.is_active &&
        t.id !== tool.id &&
        t.category_id === tool.category_id
    );
    const tagMatches = tools.filter(
      (t) =>
        t.status === "published" &&
        t.is_active &&
        t.id !== tool.id &&
        t.category_id !== tool.category_id &&
        (t.tags.some((tag) => tool.tags.includes(tag)) ||
          t.secondary_categories.includes(tool.category_slug ?? ""))
    );

    return {
      tool,
      reviews,
      alternatives: sameCategory.slice(0, 6),
      relatedTools: [...sameCategory.slice(0, 2), ...tagMatches].slice(0, 4),
    };
  }

  const row = await queryOne(`${LOCAL_TOOL_SELECT} WHERE t.slug = ?`, [slug]);
  if (!row) {
    return { tool: null, reviews: [], relatedTools: [], alternatives: [] };
  }
  const tool = mapToolRow(row);

  const reviewRows = await queryAll(
    `SELECT r.*, p.name AS user_name, p.avatar_url AS user_avatar
     FROM reviews r
     JOIN profiles p ON p.id = r.user_id
     WHERE r.tool_id = ? AND r.status = 'published'
     ORDER BY r.created_at DESC`,
    [tool.id]
  );

  const { tools: allPublished } = await listTools({ limit: 5000 });
  const sameCategory = allPublished.filter(
    (t) => t.id !== tool.id && t.category_id === tool.category_id
  );
  const tagMatches = allPublished.filter(
    (t) =>
      t.id !== tool.id &&
      t.category_id !== tool.category_id &&
      (t.tags.some((tg) => tool.tags.includes(tg)) ||
        t.secondary_categories.includes(tool.category_slug ?? ""))
  );

  return {
    tool,
    reviews: reviewRows.map(mapReviewRow),
    alternatives: sameCategory.slice(0, 6),
    relatedTools: [...sameCategory.slice(0, 2), ...tagMatches].slice(0, 4),
  };
}

export async function listGuides(): Promise<GuideItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const { data } = await supabase
      .from("guides")
      .select("*")
      .eq("status", "published")
      .order("published_at", { ascending: false });
    return (data ?? []).map(mapGuideRow);
  }
  const rows = await queryAll(
    "SELECT * FROM guides WHERE status = 'published' ORDER BY published_at DESC"
  );
  return rows.map(mapGuideRow);
}

export async function getGuideBySlug(slug: string): Promise<GuideItem | null> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    const { data } = await supabase
      .from("guides")
      .select("*")
      .eq("slug", slug)
      .single();
    return data ? mapGuideRow(data) : null;
  }
  const row = await queryOne("SELECT * FROM guides WHERE slug = ?", [slug]);
  return row ? mapGuideRow(row) : null;
}

export async function listActiveAds(
  placement?: AdvertisementItem["placement"]
): Promise<AdvertisementItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabaseReader();
    let q = supabase.from("advertisements").select("*").eq("status", "active");
    if (placement) q = q.eq("placement", placement);
    const { data } = await q.order("created_at", { ascending: false });
    return (data ?? []).map(mapAdRow);
  }
  const sql = placement
    ? "SELECT * FROM advertisements WHERE status = 'active' AND placement = ? ORDER BY created_at DESC"
    : "SELECT * FROM advertisements WHERE status = 'active' ORDER BY created_at DESC";
  const rows = await queryAll(sql, placement ? [placement] : []);
  return rows.map(mapAdRow);
}

function parseJsonArray<T>(val: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function mapDailyUpdateRow(row: Record<string, unknown>): DailyUpdateItem {
  const windowRaw = String(row.window_type ?? "daily");
  const window_type: DailyUpdateItem["window_type"] =
    windowRaw === "weekly" || windowRaw === "manual" ? windowRaw : "daily";
  return {
    id: String(row.id),
    update_date: String(row.update_date ?? ""),
    window_type,
    title: String(row.title ?? ""),
    summary: String(row.summary ?? ""),
    tools_added: Number(row.tools_added ?? 0),
    verified_logos: Number(row.verified_logos ?? 0),
    sources_checked: parseJsonArray<{ source: string; fetched: number; added: number }>(
      row.sources_checked
    ),
    added_tool_slugs: parseJsonArray<string>(row.added_tool_slugs),
    status: String(row.status ?? "completed"),
    created_at: String(row.created_at ?? ""),
  };
}

export async function listDailyUpdates(limit = 14): Promise<DailyUpdateItem[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await getSupabaseReader();
      const { data, error } = await supabase
        .from("daily_updates")
        .select("*")
        .order("update_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) return [];
      return (data ?? []).map((r) => mapDailyUpdateRow(r as Record<string, unknown>));
    } catch {
      return [];
    }
  }

  try {
    const rows = await queryAll(
      "SELECT * FROM daily_updates ORDER BY update_date DESC, created_at DESC LIMIT ?",
      [limit]
    );
    return rows.map(mapDailyUpdateRow);
  } catch {
    return [];
  }
}

export async function getLaunchDigest(): Promise<{
  dailyCount: number;
  weeklyCount: number;
  monthlyCount: number;
  latestUpdate: DailyUpdateItem | null;
  updates: DailyUpdateItem[];
}> {
  const [allRes, updates] = await Promise.all([
    listTools({ sort: "newest", limit: 5000 }),
    listDailyUpdates(10),
  ]);

  const dailyCutoff = getWindowCutoffMs("daily");
  const weeklyCutoff = getWindowCutoffMs("weekly");
  const monthlyCutoff = getWindowCutoffMs("monthly");

  let dailyCount = 0;
  let weeklyCount = 0;
  let monthlyCount = 0;

  for (const t of allRes.tools) {
    const ts = getToolEffectiveTimestamp(t);
    if (ts >= dailyCutoff) dailyCount += 1;
    if (ts >= weeklyCutoff) weeklyCount += 1;
    if (ts >= monthlyCutoff) monthlyCount += 1;
  }

  return {
    dailyCount,
    weeklyCount,
    monthlyCount,
    latestUpdate: updates[0] ?? null,
    updates,
  };
}
