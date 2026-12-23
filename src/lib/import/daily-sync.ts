import crypto from "crypto";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { executeSql } from "@/lib/db/local-db";
import { listTools } from "@/lib/db/catalog-repo";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  extractOfficialIconCandidates,
  verifyLogoAssetUrl,
} from "@/lib/import/logo-verifier";
import {
  importToolBatch,
  isValidHttpUrl,
  type ImportToolCandidate,
} from "@/lib/import/tool-importer";
import { normalizeUrl, sanitizeText } from "@/lib/utils";
import type { LogoStatus } from "@/types/database";

export type SyncWindowMode = "daily" | "weekly";

interface DiscoveredRawCandidate {
  source: string;
  name: string;
  website_url: string;
  short_description: string;
  description?: string;
  pricing_model?: string;
  company_name?: string;
  launch_date?: string | null;
  platforms?: string[];
  has_api?: boolean;
  is_open_source?: boolean;
  source_url: string;
  keywords?: string[];
  githubOwner?: string;
  hfAuthor?: string;
}

export interface DailySyncSourceStat {
  source: string;
  fetched: number;
  added: number;
}

export interface DailySyncResult {
  updateId: string;
  updateDate: string;
  windowType: SyncWindowMode;
  totalFetched: number;
  imported: number;
  verifiedLogos: number;
  skippedDuplicates: number;
  skippedInvalid: number;
  addedSlugs: string[];
  sourcesChecked: DailySyncSourceStat[];
}

const SKIP_HOST_PATTERNS = [
  "twitter.com",
  "x.com",
  "youtube.com",
  "youtu.be",
  "reddit.com",
  "linkedin.com",
  "news.ycombinator.com",
  "arxiv.org",
  "medium.com",
  "substack.com",
];

const NON_TOOL_NAME_RE =
  /^(awesome[-_\s]|interview[-_\s]?questions|study[-_\s]?guide|cheatsheet|curated[-_\s]?list|roadmap|tutorial|course)|(?:usdt[-_\s]?vcc|virtual[-_\s]?card|billing[-_\s]?guide|payment[-_\s]?methods|free[-_\s]?crack|keygen)/i;

const QUESTION_OR_ESSAY_RE =
  /^(how|why|what|when|where|who|is|are|can|should|i built a )\b/i;

function isoDateDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function unixSecondsDaysAgo(days: number): number {
  return Math.floor((Date.now() - days * 86_400_000) / 1000);
}

function isEligibleProductUrl(url: string): boolean {
  if (!isValidHttpUrl(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return !SKIP_HOST_PATTERNS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
}

async function fetchJsonWithTimeout<T>(url: string, headers: Record<string, string>, timeoutMs = 9000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchGitHubLaunches(daysBack: number, minStars: number, limit: number): Promise<DiscoveredRawCandidate[]> {
  const since = isoDateDaysAgo(daysBack);
  const query = `topic:ai created:>=${since} stars:>=${minStars}`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=${Math.min(50, limit)}`;

  const json = await fetchJsonWithTimeout<{
    items?: Array<{
      name: string;
      full_name?: string;
      html_url: string;
      homepage?: string;
      description?: string;
      created_at?: string;
      stargazers_count?: number;
      owner?: { login?: string };
      topics?: string[];
      archived?: boolean;
      fork?: boolean;
    }>;
  }>(url, {
    Accept: "application/vnd.github+json",
    "User-Agent": "AiFORALL-Daily-Directory-Sync",
  });

  const out: DiscoveredRawCandidate[] = [];
  const seenOwners = new Set<string>();
  for (const repo of json?.items ?? []) {
    if (repo.archived || repo.fork) continue;
    if (!repo.name || repo.name.length > 48 || NON_TOOL_NAME_RE.test(repo.name)) continue;

    const owner = repo.owner?.login?.trim() || "";
    const ownerKey = owner.toLowerCase();
    if (ownerKey && seenOwners.has(ownerKey)) continue;

    const homepage = repo.homepage?.trim();
    const targetUrl =
      homepage && isEligibleProductUrl(homepage) ? homepage : repo.html_url;
    if (!isEligibleProductUrl(targetUrl)) continue;
    if (ownerKey) seenOwners.add(ownerKey);
    const rawDesc = sanitizeText(repo.description || "");
    const launchDate = repo.created_at ? repo.created_at.slice(0, 10) : isoDateDaysAgo(0);

    out.push({
      source: daysBack <= 2 ? "GitHub Daily AI Launches" : "GitHub Weekly AI Launches",
      name: sanitizeText(repo.name.replace(/[-_]+/g, " ")),
      website_url: targetUrl,
      short_description:
        rawDesc.length >= 12
          ? rawDesc.slice(0, 220)
          : `${repo.name} is an open-source AI project released on GitHub by ${owner || "community"}.`,
      description:
        rawDesc.length >= 20
          ? `${rawDesc} Published at ${repo.html_url} with ${repo.stargazers_count ?? 0} GitHub stars.`
          : `${repo.name} is an open-source AI software project built by ${owner || "the community"} (${repo.html_url}).`,
      pricing_model: "Open Source",
      company_name: owner || "Open Source",
      launch_date: launchDate,
      platforms: homepage && homepage !== repo.html_url ? ["Web", "CLI", "Self Hosted"] : ["CLI", "Self Hosted"],
      is_open_source: true,
      source_url: repo.html_url,
      keywords: (repo.topics ?? []).slice(0, 12),
      githubOwner: owner || undefined,
    });
  }
  return out;
}

async function fetchHackerNewsLaunches(daysBack: number, limit: number): Promise<DiscoveredRawCandidate[]> {
  const sinceTs = unixSecondsDaysAgo(daysBack);
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=AI&tags=show_hn&numericFilters=created_at_i>${sinceTs}&hitsPerPage=${Math.min(40, limit)}`;

  const json = await fetchJsonWithTimeout<{
    hits?: Array<{
      objectID: string;
      title?: string;
      url?: string;
      created_at?: string;
      author?: string;
      story_text?: string;
    }>;
  }>(url, { "User-Agent": "AiFORALL-Daily-Directory-Sync" });

  const out: DiscoveredRawCandidate[] = [];
  for (const hit of json?.hits ?? []) {
    if (!hit.title || !hit.url || !isEligibleProductUrl(hit.url)) continue;
    const cleanTitle = hit.title.replace(/^Show HN:\s*/i, "").trim();
    if (cleanTitle.endsWith("?") || QUESTION_OR_ESSAY_RE.test(cleanTitle)) continue;

    const parts = cleanTitle.split(/\s+[-–—:|]\s+/);
    const hasDelimiter = parts.length > 1;
    const rawName = (parts[0] || cleanTitle).trim();
    if (!hasDelimiter && rawName.split(/\s+/).length > 5) continue;

    const name = sanitizeText(rawName).slice(0, 60);
    if (!name || name.length < 2 || NON_TOOL_NAME_RE.test(name)) continue;

    const subtitle = parts.slice(1).join(" - ").trim();
    const rawText = sanitizeText(hit.story_text || "");
    const shortDesc =
      subtitle.length >= 12
        ? subtitle.slice(0, 220)
        : rawText.length >= 15
          ? rawText.slice(0, 220)
          : `${cleanTitle} launched via Show HN.`;

    let githubOwner: string | undefined;
    if (hit.url.startsWith("https://github.com/")) {
      githubOwner = hit.url.replace("https://github.com/", "").split("/")[0] || undefined;
    }

    out.push({
      source: "Show HN Daily AI Launches",
      name,
      website_url: hit.url,
      short_description: shortDesc,
      description:
        rawText.length >= 25
          ? `${shortDesc} ${rawText}`.slice(0, 1200)
          : `${cleanTitle} — AI product launch indexed on AiFORALL (${hit.url}).`,
      pricing_model: hit.url.includes("github.com") ? "Open Source" : "Freemium",
      company_name: hit.author || "",
      launch_date: hit.created_at ? hit.created_at.slice(0, 10) : isoDateDaysAgo(0),
      platforms: ["Web"],
      is_open_source: hit.url.includes("github.com"),
      source_url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      keywords: ["ai", "just-launched"],
      githubOwner,
    });
  }
  return out;
}

async function fetchHuggingFaceLaunches(limit: number): Promise<DiscoveredRawCandidate[]> {
  const url = `https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=${Math.min(40, limit)}&full=true`;
  const spaces = await fetchJsonWithTimeout<
    Array<{
      id: string;
      author?: string;
      sdk?: string;
      createdAt?: string;
      tags?: string[];
      cardData?: { title?: string; short_description?: string; license?: string };
    }>
  >(url, { "User-Agent": "AiFORALL-Daily-Directory-Sync" });

  const out: DiscoveredRawCandidate[] = [];
  for (const sp of spaces ?? []) {
    const spaceUrl = `https://huggingface.co/spaces/${sp.id}`;
    const rawName = sanitizeText(sp.cardData?.title || sp.id.split("/")[1] || sp.id);
    if (!rawName || rawName.length < 2 || NON_TOOL_NAME_RE.test(rawName)) continue;

    const lic = (sp.cardData?.license || "").toLowerCase();
    const isOss = ["mit", "apache-2.0", "bsd-3-clause", "gpl-3.0"].includes(lic);
    const shortDesc =
      sanitizeText(sp.cardData?.short_description || "") ||
      `Interactive AI Space on Hugging Face created by ${sp.author || "community"} (${sp.sdk || "Gradio"}).`;

    out.push({
      source: "Hugging Face Trending Spaces",
      name: rawName.slice(0, 80),
      website_url: spaceUrl,
      short_description: shortDesc.slice(0, 220),
      description: `${shortDesc} Hosted on Hugging Face Spaces by ${sp.author || "community"}.`,
      pricing_model: isOss ? "Open Source" : "Free",
      company_name: sp.author || "Hugging Face Community",
      launch_date: sp.createdAt ? sp.createdAt.slice(0, 10) : isoDateDaysAgo(0),
      platforms: ["Web"],
      is_open_source: isOss,
      source_url: spaceUrl,
      keywords: (sp.tags ?? []).slice(0, 12),
      hfAuthor: sp.author || undefined,
    });
  }
  return out;
}

async function fetchWebsiteReachabilityAndLogo(candidate: DiscoveredRawCandidate): Promise<{
  reachable: boolean;
  logo_url: string | null;
  logo_source_url: string | null;
  logo_status: LogoStatus;
  logo_format: string | null;
  logo_last_verified_at: string | null;
  logo_alt_text: string | null;
  logo_notes: string | null;
}> {
  const now = new Date().toISOString();

  // Check official Hugging Face creator/org avatar cleanly if Space URL
  if (candidate.website_url.startsWith("https://huggingface.co/spaces/") && candidate.hfAuthor) {
    const [userJson, orgJson] = await Promise.all([
      fetchJsonWithTimeout<{ avatarUrl?: string }>(
        `https://huggingface.co/api/users/${encodeURIComponent(candidate.hfAuthor)}/overview`,
        { "User-Agent": "AiFORALL-Logo-Verifier/1.0" },
        4500
      ),
      fetchJsonWithTimeout<{ avatarUrl?: string }>(
        `https://huggingface.co/api/organizations/${encodeURIComponent(candidate.hfAuthor)}/overview`,
        { "User-Agent": "AiFORALL-Logo-Verifier/1.0" },
        4500
      ),
    ]);
    const avatarUrl = orgJson?.avatarUrl || userJson?.avatarUrl;
    if (
      avatarUrl &&
      avatarUrl.startsWith("https://") &&
      !avatarUrl.includes("/avatars/default")
    ) {
      const check = await verifyLogoAssetUrl(avatarUrl, 5000);
      if (check.ok && check.format) {
        return {
          reachable: true,
          logo_url: check.finalUrl,
          logo_source_url: candidate.website_url,
          logo_status: "verified",
          logo_format: check.format,
          logo_last_verified_at: now,
          logo_alt_text: `${candidate.name} official logo`,
          logo_notes: "Verified from Hugging Face Space creator asset",
        };
      }
    }
    return {
      reachable: true,
      logo_url: null,
      logo_source_url: candidate.website_url,
      logo_status: "missing",
      logo_format: null,
      logo_last_verified_at: null,
      logo_alt_text: null,
      logo_notes: "Hugging Face Space without standalone brand icon asset",
    };
  }

  let reachable = false;
  let finalUrl = candidate.website_url;
  let html = "";

  try {
    const res = await fetch(candidate.website_url, {
      redirect: "follow",
      signal: AbortSignal.timeout(5500),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
    });
    reachable = res.ok || res.status === 403 || res.status === 405;
    finalUrl = res.url || candidate.website_url;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (res.ok && ct.includes("html")) {
      html = (await res.text()).slice(0, 150_000);
    } else {
      await res.body?.cancel().catch(() => {});
    }
  } catch {
    return {
      reachable: Boolean(candidate.githubOwner),
      logo_url: null,
      logo_source_url: null,
      logo_status: "missing",
      logo_format: null,
      logo_last_verified_at: null,
      logo_alt_text: null,
      logo_notes: "Website unreachable during sync",
    };
  }

  if (!reachable && !candidate.githubOwner) {
    return {
      reachable: false,
      logo_url: null,
      logo_source_url: null,
      logo_status: "missing",
      logo_format: null,
      logo_last_verified_at: null,
      logo_alt_text: null,
      logo_notes: null,
    };
  }

  // 1. Official website HTML icon links + standard origin icon paths
  if (html && !finalUrl.startsWith("https://github.com/")) {
    const candidates = extractOfficialIconCandidates(html, finalUrl);
    const origin = new URL(finalUrl).origin;
    const extraDefaults = [
      `${origin}/favicon.svg`,
      `${origin}/apple-touch-icon.png`,
      `${origin}/favicon.png`,
      `${origin}/icon.svg`,
      `${origin}/icon.png`,
    ];
    for (const def of extraDefaults) {
      if (!candidates.some((c) => c.url === def)) {
        candidates.push({ url: def, score: 40 });
      }
    }

    for (const iconCandidate of candidates.slice(0, 4)) {
      const check = await verifyLogoAssetUrl(iconCandidate.url, 4500);
      if (check.ok && check.format) {
        return {
          reachable: true,
          logo_url: check.finalUrl,
          logo_source_url: finalUrl,
          logo_status: "verified",
          logo_format: check.format,
          logo_last_verified_at: now,
          logo_alt_text: `${candidate.name} official logo`,
          logo_notes: "Verified from official website icon asset",
        };
      }
    }
  }

  // 2. Official GitHub owner/organization avatar for GitHub-linked tools
  if (candidate.githubOwner) {
    const ownerAvatar = `https://github.com/${encodeURIComponent(candidate.githubOwner)}.png?size=128`;
    const check = await verifyLogoAssetUrl(ownerAvatar, 5000);
    if (check.ok && check.format) {
      return {
        reachable: true,
        logo_url: ownerAvatar,
        logo_source_url: `https://github.com/${candidate.githubOwner}`,
        logo_status: "verified",
        logo_format: check.format,
        logo_last_verified_at: now,
        logo_alt_text: `${candidate.name} official logo`,
        logo_notes: "Verified from official GitHub repository owner asset",
      };
    }
  }

  return {
    reachable: true,
    logo_url: null,
    logo_source_url: candidate.website_url,
    logo_status: "missing",
    logo_format: null,
    logo_last_verified_at: null,
    logo_alt_text: null,
    logo_notes: "Official logo not published or pending admin review",
  };
}

async function processWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (idx < items.length) {
        const i = idx++;
        results[i] = await fn(items[i]);
      }
    })
  );
  return results;
}

async function recordDailyUpdateLog(entry: {
  id: string;
  update_date: string;
  window_type: SyncWindowMode;
  title: string;
  summary: string;
  tools_added: number;
  verified_logos: number;
  sources_checked: DailySyncSourceStat[];
  added_tool_slugs: string[];
  created_at: string;
}): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = isServiceRoleConfigured()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    await supabase.from("daily_updates").insert(entry);
    return;
  }

  await executeSql(
    `INSERT INTO daily_updates (
      id, update_date, window_type, title, summary, tools_added,
      verified_logos, sources_checked, added_tool_slugs, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)`,
    [
      entry.id,
      entry.update_date,
      entry.window_type,
      entry.title,
      entry.summary,
      entry.tools_added,
      entry.verified_logos,
      JSON.stringify(entry.sources_checked),
      JSON.stringify(entry.added_tool_slugs),
      entry.created_at,
    ]
  );
}

/**
 * Discovers, validates, logo-verifies, and publishes newly launched daily & weekly
 * AI tools across configured public sources, recording a structured daily update entry.
 */
export async function runDailyAiToolsSync(options?: {
  window?: SyncWindowMode;
  adminId?: string | null;
  maxPerSource?: number;
}): Promise<DailySyncResult> {
  const windowType: SyncWindowMode = options?.window === "weekly" ? "weekly" : "daily";
  const maxPerSource = Math.max(4, Math.min(25, options?.maxPerSource ?? 14));
  const now = new Date();
  const nowIso = now.toISOString();
  const updateDate = nowIso.slice(0, 10);

  const [existingRes, ghDaily, ghWeekly, hnLaunches, hfSpaces] = await Promise.all([
    listTools({ status: "all", includeInactive: true, limit: 5000 }),
    fetchGitHubLaunches(2, 10, maxPerSource),
    fetchGitHubLaunches(7, windowType === "weekly" ? 20 : 35, maxPerSource),
    fetchHackerNewsLaunches(windowType === "weekly" ? 7 : 3, maxPerSource),
    fetchHuggingFaceLaunches(maxPerSource),
  ]);

  const seenUrls = new Set(existingRes.tools.map((t) => normalizeUrl(t.website_url)));
  const seenNames = new Set(existingRes.tools.map((t) => t.name.trim().toLowerCase()));

  const allRaw = [...ghDaily, ...ghWeekly, ...hnLaunches, ...hfSpaces];
  const dedupedNew: DiscoveredRawCandidate[] = [];

  for (const item of allRaw) {
    const normUrl = normalizeUrl(item.website_url);
    const normName = item.name.trim().toLowerCase();
    if (seenUrls.has(normUrl) || seenNames.has(normName)) continue;
    seenUrls.add(normUrl);
    seenNames.add(normName);
    dedupedNew.push(item);
  }

  // Verify reachability and authentic official logos in parallel
  const enriched = await processWithConcurrency(dedupedNew.slice(0, 36), 6, async (raw) => {
    const check = await fetchWebsiteReachabilityAndLogo(raw);
    return { raw, check };
  });

  const sourceTrack = new Map<string, { fetched: number; added: number }>();
  for (const item of allRaw) {
    const cur = sourceTrack.get(item.source) ?? { fetched: 0, added: 0 };
    cur.fetched += 1;
    sourceTrack.set(item.source, cur);
  }

  const readyToImport: Array<ImportToolCandidate & { _source: string }> = [];
  for (const { raw, check } of enriched) {
    if (!check.reachable) continue;
    readyToImport.push({
      _source: raw.source,
      name: raw.name,
      website_url: raw.website_url,
      short_description: raw.short_description,
      description: raw.description,
      pricing_model: raw.pricing_model,
      company_name: raw.company_name,
      launch_date: raw.launch_date,
      published_at: nowIso,
      platforms: raw.platforms,
      has_api: raw.has_api,
      is_open_source: raw.is_open_source,
      is_verified: check.logo_status === "verified",
      status: check.logo_status === "verified" ? "published" : "pending",
      source_url: raw.source_url,
      keywords: raw.keywords,
      logo_url: check.logo_url,
      logo_source_url: check.logo_source_url,
      logo_status: check.logo_status,
      logo_format: check.logo_format,
      logo_last_verified_at: check.logo_last_verified_at,
      logo_alt_text: check.logo_alt_text,
      logo_notes: check.logo_notes,
    });
  }

  const batchSummary = await importToolBatch({
    adminId: options?.adminId ?? null,
    items: readyToImport,
    sourceType: "api",
    sourceName: `Automated ${windowType === "weekly" ? "Weekly" : "Daily"} AI Launch Sync (${updateDate})`,
    publishImmediately: true,
  });

  for (const item of readyToImport) {
    if (!isValidHttpUrl(item.website_url)) continue;
    const cur = sourceTrack.get(item._source) ?? { fetched: 0, added: 0 };
    cur.added += 1;
    sourceTrack.set(item._source, cur);
  }

  const sourcesChecked: DailySyncSourceStat[] = [...sourceTrack.entries()].map(
    ([source, stat]) => ({
      source,
      fetched: stat.fetched,
      added: Math.min(stat.added, batchSummary.imported),
    })
  );

  const updateId = crypto.randomUUID();
  const title = `${windowType === "weekly" ? "Weekly" : "Daily"} AI Tools Update — ${updateDate}`;
  const summary =
    batchSummary.imported > 0
      ? `Discovered and verified ${batchSummary.imported} newly launched AI tools across live daily & weekly feeds (${batchSummary.verifiedLogos} with verified official logos).`
      : `Checked ${allRaw.length} daily & weekly launch candidates across live feeds; directory is already up to date.`;

  await recordDailyUpdateLog({
    id: updateId,
    update_date: updateDate,
    window_type: windowType,
    title,
    summary,
    tools_added: batchSummary.imported,
    verified_logos: batchSummary.verifiedLogos,
    sources_checked: sourcesChecked,
    added_tool_slugs: batchSummary.addedSlugs,
    created_at: nowIso,
  });

  return {
    updateId,
    updateDate,
    windowType,
    totalFetched: allRaw.length,
    imported: batchSummary.imported,
    verifiedLogos: batchSummary.verifiedLogos,
    skippedDuplicates: batchSummary.skippedDuplicates + (allRaw.length - dedupedNew.length),
    skippedInvalid: batchSummary.skippedInvalid,
    addedSlugs: batchSummary.addedSlugs,
    sourcesChecked,
  };
}
