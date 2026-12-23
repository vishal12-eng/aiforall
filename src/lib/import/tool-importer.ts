import crypto from "crypto";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  executeSql,
  getLocalDb,
  persistLocalDb,
  queryAll,
} from "@/lib/db/local-db";
import { recordAuditLog } from "@/lib/db/admin-repo";
import { listCategories, listTools } from "@/lib/db/catalog-repo";
import { normalizeUrl, sanitizeText, slugify } from "@/lib/utils";
import type { Category, ImportLogItem, LogoStatus, PricingModel } from "@/types/database";

export interface ImportToolCandidate {
  name: string;
  website_url: string;
  short_description: string;
  description?: string;
  category?: string;
  secondary_categories?: string[];
  pricing_model?: string;
  starting_price?: string;
  company_name?: string;
  launch_date?: string | null;
  published_at?: string;
  platforms?: string[];
  features?: string[];
  use_cases?: string[];
  has_api?: boolean;
  is_open_source?: boolean;
  is_verified?: boolean;
  status?: "published" | "pending";
  source_url?: string;
  keywords?: string[];
  logo_url?: string | null;
  logo_source_url?: string | null;
  logo_status?: LogoStatus;
  logo_format?: string | null;
  logo_last_verified_at?: string | null;
  logo_alt_text?: string | null;
  logo_notes?: string | null;
}

const KEYWORD_CATEGORY_RULES: Array<[RegExp, string]> = [
  [/\bmcp\b|model context protocol/i, "mcp-servers"],
  [/\brag\b|retrieval[- ]augmented|rerank|chunking|firecrawl|crawl/i, "rag-tools"],
  [/vector\s*db|vector\s*database|embedding|faiss|chroma|qdrant|milvus|pinecone|weaviate/i, "vector-databases"],
  [/\bagent\b|multi[- ]agent|autonomous|crew|autogen|langgraph|swarm/i, "ai-agent-frameworks"],
  [/chatbot|chat\s*ui|chatgpt|ollama|llm\s*chat|conversational/i, "ai-chatbots"],
  [/coding|copilot|code\s*gen|ide\b|vscode|swe|programmer|refactor|developer\s*tool/i, "ai-coding-assistants"],
  [/no[- ]code|app\s*builder|website\s*builder|ui\s*gen/i, "ai-app-builders"],
  [/text[- ]to[- ]image|stable\s*diffusion|flux|comfyui|image\s*gen|diffusion|midjourney/i, "ai-image-generation"],
  [/image\s*edit|inpaint|upscal|background\s*remov|photo\s*enhanc|ocr/i, "ai-image-editing"],
  [/text[- ]to[- ]video|video\s*gen|sora|runway|video\s*edit|lip[- ]sync|avatar/i, "ai-video-generation"],
  [/text[- ]to[- ]speech|\btts\b|voice\s*clon|speech\s*synth|bark|kokoro|piper/i, "text-to-speech"],
  [/speech[- ]to[- ]text|\basr\b|whisper|transcri|diarization/i, "speech-to-text"],
  [/music|audio\s*gen|song|stem|audiocraft/i, "ai-music-generation"],
  [/3d\b|mesh|nerf|gaussian\s*splat|blender|shap-e|tripo/i, "ai-3d-generation"],
  [/workflow|automation|zapier|n8n|scraper|browser[- ]use/i, "workflow-automation"],
  [/\bseo\b|marketing|copywriting|social\s*media|ad\s*creative/i, "ai-marketing"],
  [/\bsales\b|\bcrm\b|lead\s*gen|outreach/i, "ai-sales"],
  [/support|helpdesk|ticket/i, "ai-customer-support"],
  [/\blegal\b|contract|law/i, "ai-legal-tools"],
  [/health|medical|clinical|biomed|radiology|protein|drug/i, "ai-healthcare"],
  [/finance|accounting|trading|stock|invoice/i, "ai-finance"],
  [/cybersecurity|security|vuln|pentest|guardrail|red[- ]team/i, "ai-cybersecurity"],
  [/translat|multilingual|locali[sz]ation/i, "ai-translation"],
  [/resume|career|interview|recruit|\bhr\b/i, "ai-career-tools"],
  [/educat|tutor|study|flashcard|learning|quiz/i, "ai-education"],
  [/data\s*analy|sql|pandas|dataframe|chart|\bbi\b/i, "ai-data-analysis"],
  [/pdf|document|markdown|knowledge\s*base/i, "ai-pdf-tools"],
  [/eval|benchmark|observability|tracing|monitor|mlops/i, "ai-evaluation-tools"],
  [/detect|deepfake|watermark|provenance/i, "ai-detection"],
  [/game|npc|unity|unreal|godot/i, "ai-game-development"],
  [/robot|embodied|ros2|drone/i, "ai-robotics"],
  [/search|research|paper|arxiv|citation/i, "ai-research"],
];

export function assignCategoryForCandidate(
  candidate: ImportToolCandidate,
  categories: Category[]
): string {
  const bySlug = new Map(categories.map((c) => [c.slug, c.id]));
  if (candidate.category) {
    const s = slugify(candidate.category);
    if (bySlug.has(s)) return bySlug.get(s)!;
    const exactName = categories.find(
      (c) => c.name.toLowerCase() === candidate.category!.trim().toLowerCase()
    );
    if (exactName) return exactName.id;
  }

  const text = [
    candidate.name,
    candidate.short_description,
    candidate.category ?? "",
    ...(candidate.keywords ?? []),
  ].join(" ");

  for (const [regex, slug] of KEYWORD_CATEGORY_RULES) {
    if (regex.test(text) && bySlug.has(slug)) {
      return bySlug.get(slug)!;
    }
  }

  return bySlug.get("other-ai-tools") ?? categories[0].id;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvToolImport(csvText: string): ImportToolCandidate[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const nameIdx = idx(["name", "tool_name", "title"]);
  const urlIdx = idx(["website_url", "official_website", "url", "website"]);
  const descIdx = idx(["short_description", "description", "summary"]);
  const catIdx = idx(["category", "category_slug", "category_name", "primary_category"]);
  const pricingIdx = idx(["pricing_model", "pricing_type", "pricing"]);
  const companyIdx = idx(["company", "company_name", "maker"]);
  const priceIdx = idx(["starting_price", "price"]);
  const platIdx = idx(["platforms", "platform"]);
  const apiIdx = idx(["has_api", "api"]);
  const ossIdx = idx(["is_open_source", "open_source"]);

  if (nameIdx === -1 || urlIdx === -1) {
    throw new Error(
      "CSV must include 'name' and 'website_url' (or 'official_website') columns."
    );
  }

  const items: ImportToolCandidate[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const name = sanitizeText(cols[nameIdx] || "");
    const website_url = (cols[urlIdx] || "").trim();
    if (!name || !website_url) continue;

    const shortDesc = sanitizeText(
      cols[descIdx] || `${name} AI software platform.`
    );
    items.push({
      name,
      website_url,
      short_description: shortDesc.slice(0, 220),
      description:
        shortDesc.length >= 20
          ? shortDesc
          : `${shortDesc} Verified external tool import.`,
      category: cols[catIdx] || undefined,
      pricing_model: cols[pricingIdx] || "Unknown",
      company_name: cols[companyIdx] || "",
      starting_price: cols[priceIdx] || "",
      platforms: cols[platIdx]
        ? cols[platIdx]
            .split(/[|;]/)
            .map((p) => p.trim())
            .filter(Boolean)
        : ["Web"],
      has_api: ["true", "1", "yes"].includes((cols[apiIdx] || "").toLowerCase()),
      is_open_source: ["true", "1", "yes"].includes(
        (cols[ossIdx] || "").toLowerCase()
      ),
    });
  }
  return items;
}

export function normalizePricing(raw?: string): PricingModel {
  const val = (raw || "").trim().toLowerCase();
  if (val === "free") return "Free";
  if (val === "freemium") return "Freemium";
  if (val === "paid") return "Paid";
  if (val === "free trial" || val === "trial") return "Free Trial";
  if (val === "open source" || val === "opensource") return "Open Source";
  return "Unknown";
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname && parsed.hostname.includes("."))
    );
  } catch {
    return false;
  }
}

export async function recordImportLog(
  log: Omit<ImportLogItem, "id" | "created_at">
): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = isServiceRoleConfigured()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    await supabase.from("import_logs").insert({
      source_type: log.source_type,
      source_name: log.source_name,
      total_processed: log.total_processed,
      imported_count: log.imported_count,
      skipped_duplicates: log.skipped_duplicates,
      status: log.status,
      notes: log.notes,
      created_by: log.created_by,
    });
    return;
  }

  await executeSql(
    `INSERT INTO import_logs (id, source_type, source_name, total_processed, imported_count, skipped_duplicates, status, notes, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      log.source_type,
      log.source_name,
      log.total_processed,
      log.imported_count,
      log.skipped_duplicates,
      log.status,
      log.notes,
      log.created_by,
      now,
    ]
  );
}

export async function listImportLogs(): Promise<ImportLogItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = isServiceRoleConfigured()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data } = await supabase
      .from("import_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40);
    return (data ?? []) as ImportLogItem[];
  }
  const rows = await queryAll(
    "SELECT * FROM import_logs ORDER BY created_at DESC LIMIT 40"
  );
  return rows.map((r) => ({
    id: String(r.id),
    source_type: String(r.source_type),
    source_name: String(r.source_name),
    total_processed: Number(r.total_processed),
    imported_count: Number(r.imported_count),
    skipped_duplicates: Number(r.skipped_duplicates),
    status: String(r.status),
    notes: String(r.notes ?? ""),
    created_by: r.created_by ? String(r.created_by) : null,
    created_at: String(r.created_at),
  }));
}

export async function importToolBatch(params: {
  adminId: string | null;
  items: ImportToolCandidate[];
  sourceType: "csv" | "json" | "api";
  sourceName: string;
  publishImmediately?: boolean;
}) {
  const [categories, existingToolsRes] = await Promise.all([
    listCategories(),
    listTools({ status: "all", includeInactive: true, limit: 5000 }),
  ]);

  const seenUrls = new Set(
    existingToolsRes.tools.map((t) => normalizeUrl(t.website_url))
  );
  const seenSlugs = new Set(existingToolsRes.tools.map((t) => t.slug));
  const seenNames = new Set(
    existingToolsRes.tools.map((t) => t.name.trim().toLowerCase())
  );

  const now = new Date().toISOString();
  const rowsToInsert: Array<{
    id: string;
    name: string;
    slug: string;
    short_description: string;
    description: string;
    website_url: string;
    normalized_url: string;
    category_id: string;
    secondary_categories: string[];
    pricing_model: PricingModel;
    starting_price: string;
    company_name: string;
    launch_date: string | null;
    published_at: string;
    features: string[];
    use_cases: string[];
    platforms: string[];
    keywords: string[];
    is_free: boolean;
    has_free_trial: boolean;
    has_api: boolean;
    is_open_source: boolean;
    is_verified: boolean;
    verification_status: "verified" | "pending";
    source_url: string;
    status: "published" | "pending";
    logo_url: string | null;
    logo_source_url: string | null;
    logo_status: LogoStatus;
    logo_format: string | null;
    logo_last_verified_at: string | null;
    logo_alt_text: string | null;
    logo_notes: string | null;
  }> = [];

  let skippedDuplicates = 0;
  let skippedInvalid = 0;

  for (const item of params.items) {
    const cleanName = sanitizeText(item.name || "");
    if (!cleanName || cleanName.length < 2 || !isValidHttpUrl(item.website_url)) {
      skippedInvalid += 1;
      continue;
    }
    const normUrl = normalizeUrl(item.website_url);
    const normName = cleanName.toLowerCase();
    if (seenUrls.has(normUrl) || seenNames.has(normName)) {
      skippedDuplicates += 1;
      continue;
    }

    let candidateSlug = slugify(cleanName) || `tool-${crypto.randomBytes(3).toString("hex")}`;
    if (seenSlugs.has(candidateSlug)) {
      candidateSlug = `${candidateSlug}-${crypto.randomBytes(2).toString("hex")}`;
    }

    seenUrls.add(normUrl);
    seenNames.add(normName);
    seenSlugs.add(candidateSlug);

    const pricing = normalizePricing(item.pricing_model);
    const shortDesc =
      sanitizeText(item.short_description || "").length >= 10
        ? sanitizeText(item.short_description).slice(0, 240)
        : `${cleanName} AI tool discovered via ${params.sourceName}.`;
    const fullDesc =
      item.description && sanitizeText(item.description).length >= 20
        ? sanitizeText(item.description).slice(0, 3500)
        : `${shortDesc} Official link: ${item.website_url.trim()}`;

    const verifiedFlag = Boolean(item.is_verified);
    const hasVerifiedLogo = Boolean(item.logo_url && item.logo_status === "verified");
    const resolvedLogoStatus: LogoStatus =
      item.logo_status ?? (hasVerifiedLogo ? "verified" : item.logo_url ? "unverified" : "missing");
    const resolvedPublishedAt =
      item.published_at && !Number.isNaN(new Date(item.published_at).getTime())
        ? item.published_at
        : now;

    rowsToInsert.push({
      id: crypto.randomUUID(),
      name: cleanName.slice(0, 100),
      slug: candidateSlug,
      short_description: shortDesc,
      description: fullDesc,
      website_url: item.website_url.trim(),
      normalized_url: normUrl,
      category_id: assignCategoryForCandidate(item, categories),
      secondary_categories: item.secondary_categories ?? [],
      pricing_model: pricing,
      starting_price: item.starting_price ?? "",
      company_name: sanitizeText(item.company_name ?? "").slice(0, 120),
      launch_date: item.launch_date ?? null,
      published_at: resolvedPublishedAt,
      features: item.features ?? [],
      use_cases: item.use_cases ?? [],
      platforms: item.platforms?.length ? item.platforms : ["Web"],
      keywords: (item.keywords ?? []).slice(0, 15),
      is_free: pricing === "Free" || pricing === "Open Source",
      has_free_trial: pricing === "Free Trial",
      has_api: Boolean(item.has_api),
      is_open_source: Boolean(item.is_open_source || pricing === "Open Source"),
      is_verified: verifiedFlag,
      verification_status: verifiedFlag ? "verified" : "pending",
      source_url: item.source_url ?? params.sourceName,
      status: item.status ?? (params.publishImmediately === false ? "pending" : "published"),
      logo_url: resolvedLogoStatus === "verified" ? item.logo_url ?? null : null,
      logo_source_url: item.logo_source_url ?? null,
      logo_status: resolvedLogoStatus,
      logo_format: item.logo_format ?? null,
      logo_last_verified_at:
        resolvedLogoStatus === "verified" ? item.logo_last_verified_at ?? now : null,
      logo_alt_text:
        item.logo_alt_text ?? (resolvedLogoStatus === "verified" ? `${cleanName.slice(0, 100)} official logo` : null),
      logo_notes: item.logo_notes ?? null,
    });
  }

  if (rowsToInsert.length > 0) {
    if (isSupabaseConfigured()) {
      const supabase = isServiceRoleConfigured()
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
      const CHUNK = 100;
      for (let i = 0; i < rowsToInsert.length; i += CHUNK) {
        const chunk = rowsToInsert.slice(i, i + CHUNK).map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          logo_url: r.logo_url,
          logo_source_url: r.logo_source_url,
          logo_status: r.logo_status,
          logo_format: r.logo_format,
          logo_last_verified_at: r.logo_last_verified_at,
          logo_alt_text: r.logo_alt_text,
          logo_notes: r.logo_notes,
          short_description: r.short_description,
          description: r.description,
          website_url: r.website_url,
          normalized_url: r.normalized_url,
          category_id: r.category_id,
          secondary_categories: r.secondary_categories,
          pricing_model: r.pricing_model,
          pricing_details: r.pricing_model === "Unknown" ? "Pricing not verified yet." : r.pricing_model,
          starting_price: r.starting_price,
          company_name: r.company_name,
          launch_date: r.launch_date,
          features: r.features,
          use_cases: r.use_cases,
          platforms: r.platforms,
          tags: r.keywords,
          keywords: r.keywords,
          is_free: r.is_free,
          has_free_trial: r.has_free_trial,
          has_api: r.has_api,
          is_open_source: r.is_open_source,
          is_verified: r.is_verified,
          verification_status: r.verification_status,
          source_url: r.source_url,
          status: r.status,
          is_active: true,
          published_at: r.published_at,
          last_verified_at: r.is_verified ? now : null,
        }));
        const { error } = await supabase.from("tools").insert(chunk);
        if (error) throw new Error(error.message);
      }

      try {
        const { data: allTasks } = await supabase
          .from("tasks")
          .select("id, category_id");
        if (allTasks && allTasks.length > 0) {
          const ttRows: Array<{ tool_id: string; task_id: string; relevance_score: number }> = [];
          for (const r of rowsToInsert) {
            const matched = allTasks
              .filter((tk) => tk.category_id === r.category_id)
              .slice(0, 3);
            for (let idx = 0; idx < matched.length; idx += 1) {
              ttRows.push({
                tool_id: r.id,
                task_id: matched[idx].id,
                relevance_score: 90 - idx * 5,
              });
            }
          }
          if (ttRows.length > 0) {
            await supabase.from("tool_tasks").upsert(ttRows);
          }
        }
      } catch {
        // Non-blocking task mapping
      }
    } else {
      const db = await getLocalDb();
      const taskRows = db.exec("SELECT id, category_id FROM tasks WHERE category_id IS NOT NULL");
      const tasksByCat = new Map<string, string[]>();
      for (const row of taskRows[0]?.values ?? []) {
        const tid = String(row[0]);
        const cid = String(row[1]);
        const list = tasksByCat.get(cid) ?? [];
        list.push(tid);
        tasksByCat.set(cid, list);
      }

      db.run("BEGIN TRANSACTION;");
      try {
        const stmt = db.prepare(`
          INSERT OR IGNORE INTO tools (
            id, name, slug, logo_url, logo_source_url, logo_status, logo_format,
            logo_last_verified_at, logo_alt_text, logo_notes, description, short_description, website_url,
            category_id, secondary_categories, pricing_model, pricing_details,
            starting_price, company_name, launch_date, features, use_cases, pros,
            limitations, platforms, tags, keywords, screenshots, is_featured, is_sponsored,
            is_editors_choice, is_trending, is_verified, is_free, has_free_trial,
            is_active, has_api, is_open_source, verification_status, normalized_url,
            source_url, status, last_verified_at, published_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?, ?, '[]', 0, 0, 0, 0, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const ttStmt = db.prepare(
          "INSERT OR IGNORE INTO tool_tasks (tool_id, task_id, relevance_score) VALUES (?, ?, ?)"
        );

        for (const r of rowsToInsert) {
          stmt.run([
            r.id,
            r.name,
            r.slug,
            r.logo_url,
            r.logo_source_url,
            r.logo_status,
            r.logo_format,
            r.logo_last_verified_at,
            r.logo_alt_text,
            r.logo_notes,
            r.description,
            r.short_description,
            r.website_url,
            r.category_id,
            JSON.stringify(r.secondary_categories),
            r.pricing_model,
            r.pricing_model === "Unknown"
              ? "Pricing not verified on official source yet."
              : r.pricing_model,
            r.starting_price,
            r.company_name,
            r.launch_date,
            JSON.stringify(r.features),
            JSON.stringify(r.use_cases),
            JSON.stringify(r.platforms),
            JSON.stringify(r.keywords),
            JSON.stringify(r.keywords),
            r.is_verified ? 1 : 0,
            r.is_free ? 1 : 0,
            r.has_free_trial ? 1 : 0,
            r.has_api ? 1 : 0,
            r.is_open_source ? 1 : 0,
            r.verification_status,
            r.normalized_url,
            r.source_url,
            r.status,
            r.is_verified ? now : null,
            r.published_at,
            now,
            now,
          ]);

          const matchedTasks = (tasksByCat.get(r.category_id) ?? []).slice(0, 3);
          for (let idx = 0; idx < matchedTasks.length; idx += 1) {
            ttStmt.run([r.id, matchedTasks[idx], 90 - idx * 5]);
          }
        }
        stmt.free();
        ttStmt.free();
        db.run("COMMIT;");
        persistLocalDb(db);
      } catch (err) {
        db.run("ROLLBACK;");
        throw err;
      }
    }
  }

  await recordImportLog({
    source_type: params.sourceType,
    source_name: params.sourceName,
    total_processed: params.items.length,
    imported_count: rowsToInsert.length,
    skipped_duplicates: skippedDuplicates,
    status: "completed",
    notes:
      skippedInvalid > 0
        ? `Skipped ${skippedInvalid} invalid URL rows.`
        : "Completed cleanly.",
    created_by: params.adminId,
  });

  if (params.adminId) {
    await recordAuditLog({
      adminId: params.adminId,
      action: "bulk_import_tools",
      targetType: "import",
      targetId: params.sourceName,
      details: {
        imported: rowsToInsert.length,
        skippedDuplicates,
        skippedInvalid,
      },
    });
  }

  const verifiedLogos = rowsToInsert.filter((r) => r.logo_status === "verified").length;
  const addedSlugs = rowsToInsert.map((r) => r.slug);

  return {
    totalProcessed: params.items.length,
    imported: rowsToInsert.length,
    skippedDuplicates,
    skippedInvalid,
    verifiedLogos,
    addedSlugs,
  };
}

export async function discoverFromAuthorizedPublicApi(
  adminId: string | null,
  provider: "github-ai" | "huggingface-spaces",
  limit = 15
) {
  const candidates: ImportToolCandidate[] = [];

  if (provider === "github-ai") {
    const res = await fetch(
      `https://api.github.com/search/repositories?q=topic:ai-agent+stars:>500&sort=stars&order=desc&per_page=${Math.min(100, limit)}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "AiFORALL-Directory-Indexer",
        },
      }
    );
    if (!res.ok) {
      throw new Error(`GitHub Public API responded with HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      items?: Array<{
        name: string;
        html_url: string;
        homepage?: string;
        description?: string;
        owner?: { login?: string };
        topics?: string[];
        archived?: boolean;
      }>;
    };
    for (const repo of json.items ?? []) {
      if (repo.archived) continue;
      const targetUrl =
        repo.homepage && isValidHttpUrl(repo.homepage)
          ? repo.homepage
          : repo.html_url;
      candidates.push({
        name: repo.name,
        website_url: targetUrl,
        short_description:
          repo.description?.slice(0, 220) ||
          `Open-source AI repository on GitHub by ${repo.owner?.login || "community"}.`,
        pricing_model: "Open Source",
        company_name: repo.owner?.login || "Open Source",
        platforms: ["CLI", "Self Hosted"],
        is_open_source: true,
        is_verified: false,
        source_url: repo.html_url,
        keywords: repo.topics ?? [],
      });
    }
  } else {
    const res = await fetch(
      `https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=${Math.min(500, limit)}&full=true`,
      {
        headers: { "User-Agent": "AiFORALL-Directory-Indexer" },
      }
    );
    if (!res.ok) {
      throw new Error(`Hugging Face API responded with HTTP ${res.status}`);
    }
    const spaces = (await res.json()) as Array<{
      id: string;
      author?: string;
      sdk?: string;
      tags?: string[];
      cardData?: { title?: string; short_description?: string; license?: string };
    }>;
    for (const sp of spaces) {
      const url = `https://huggingface.co/spaces/${sp.id}`;
      const rawName = sp.cardData?.title || sp.id.split("/")[1] || sp.id;
      const lic = (sp.cardData?.license || "").toLowerCase();
      const isOss = ["mit", "apache-2.0", "bsd-3-clause", "gpl-3.0"].includes(lic);
      candidates.push({
        name: rawName,
        website_url: url,
        short_description:
          sp.cardData?.short_description ||
          `Interactive AI Space hosted on Hugging Face by ${sp.author || "community"} (${sp.sdk || "Gradio"}).`,
        pricing_model: isOss ? "Open Source" : "Unknown",
        company_name: sp.author || "Hugging Face Community",
        platforms: ["Web"],
        is_open_source: isOss,
        is_verified: false,
        source_url: url,
        keywords: sp.tags ?? [],
      });
    }
  }

  return importToolBatch({
    adminId,
    items: candidates,
    sourceType: "api",
    sourceName: provider,
    publishImmediately: true,
  });
}

export async function verifyToolUrlsBatch(adminId: string, limit = 10) {
  const { tools } = await listTools({ status: "published", limit: 100 });
  const slice = tools.slice(0, limit);
  const results: Array<{
    name: string;
    url: string;
    status: number | string;
    ok: boolean;
  }> = [];

  for (const tool of slice) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(tool.website_url, {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "AiFORALL-LinkVerifier/1.0" },
      });
      clearTimeout(timeout);
      const ok = res.status < 400 || res.status === 403 || res.status === 405;
      if (ok && !isSupabaseConfigured()) {
        await executeSql(
          "UPDATE tools SET last_verified_at = ?, is_verified = 1, verification_status = 'verified' WHERE id = ?",
          [new Date().toISOString(), tool.id]
        );
      }
      results.push({
        name: tool.name,
        url: tool.website_url,
        status: res.status,
        ok,
      });
    } catch {
      results.push({
        name: tool.name,
        url: tool.website_url,
        status: "timeout/unreachable",
        ok: false,
      });
    }
  }

  await recordAuditLog({
    adminId,
    action: "verify_tool_urls",
    targetType: "tools",
    targetId: `checked:${results.length}`,
  });

  return results;
}
