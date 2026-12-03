import { getLocalDb, queryAll, queryOne } from "../src/lib/db/local-db";
import {
  importToolBatch,
  isValidHttpUrl,
  type ImportToolCandidate,
} from "../src/lib/import/tool-importer";

const GITHUB_QUERIES = [
  "topic:ai-tools+stars:>40",
  "topic:ai-agent+stars:>80",
  "topic:mcp-server+stars:>15",
  "topic:llm+stars:>300",
  "topic:generative-ai+stars:>100",
  "topic:rag+stars:>80",
  "topic:stable-diffusion+stars:>120",
  "topic:text-to-speech+stars:>40",
  "topic:comfyui+stars:>40",
];

const NPM_QUERIES = [
  "mcp server ai",
  "ai agent llm",
  "rag vector langchain",
  "ai coding cli",
];

async function fetchHuggingFaceSpaces(
  sort: "likes" | "trendingScore",
  limit = 1000
): Promise<ImportToolCandidate[]> {
  const url = `https://huggingface.co/api/spaces?sort=${sort}&direction=-1&limit=${limit}&full=true`;
  const res = await fetch(url, {
    headers: { "User-Agent": "AiFORALL-Directory-Importer/1.0" },
  });
  if (!res.ok) {
    console.warn(`Hugging Face (${sort}) returned ${res.status}`);
    return [];
  }
  const spaces = (await res.json()) as Array<{
    id: string;
    author?: string;
    sdk?: string;
    tags?: string[];
    private?: boolean;
    disabled?: boolean;
    runtime?: { stage?: string };
    cardData?: {
      title?: string;
      short_description?: string;
      license?: string;
    };
  }>;

  const out: ImportToolCandidate[] = [];
  for (const sp of spaces) {
    if (sp.private || sp.disabled) continue;
    const stage = sp.runtime?.stage || "";
    if (stage.includes("ERROR")) continue;

    const spaceUrl = `https://huggingface.co/spaces/${sp.id}`;
    const rawName = (sp.cardData?.title || sp.id.split("/")[1] || sp.id).trim();
    const lic = (sp.cardData?.license || "").toLowerCase();
    const isOss = ["mit", "apache-2.0", "bsd-3-clause", "gpl-3.0", "bsd-2-clause"].includes(lic);

    out.push({
      name: rawName,
      website_url: spaceUrl,
      short_description:
        sp.cardData?.short_description?.trim() ||
        `Public interactive AI application (${sp.sdk || "Gradio"}) hosted on Hugging Face by ${sp.author || "community"}.`,
      pricing_model: isOss ? "Open Source" : "Unknown",
      company_name: sp.author || "Hugging Face Community",
      platforms: ["Web"],
      has_api: sp.sdk === "gradio",
      is_open_source: isOss,
      is_verified: false,
      source_url: spaceUrl,
      keywords: [...(sp.tags ?? []), sp.sdk || "ai-space"].filter(Boolean),
    });
  }
  return out;
}

async function fetchGitHubRepos(query: string): Promise<ImportToolCandidate[]> {
  const url = `https://api.github.com/search/repositories?q=${query}&sort=stars&order=desc&per_page=100`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "AiFORALL-Directory-Importer/1.0",
    },
  });
  if (!res.ok) {
    console.warn(`GitHub query "${query}" returned ${res.status}`);
    return [];
  }
  const json = (await res.json()) as {
    items?: Array<{
      name: string;
      full_name: string;
      html_url: string;
      homepage?: string | null;
      description?: string | null;
      archived?: boolean;
      disabled?: boolean;
      license?: { spdx_id?: string | null } | null;
      owner?: { login?: string };
      topics?: string[];
      language?: string | null;
    }>;
  };

  const out: ImportToolCandidate[] = [];
  for (const repo of json.items ?? []) {
    if (repo.archived || repo.disabled) continue;
    const targetUrl =
      repo.homepage && isValidHttpUrl(repo.homepage)
        ? repo.homepage
        : repo.html_url;
    const isOss = Boolean(repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION");

    out.push({
      name: repo.name.replace(/[-_]+/g, " "),
      website_url: targetUrl,
      short_description:
        repo.description?.trim() ||
        `Open-source AI project (${repo.full_name}) maintained by ${repo.owner?.login || "community"}.`,
      pricing_model: isOss ? "Open Source" : "Unknown",
      company_name: repo.owner?.login || "Open Source",
      platforms: ["CLI", "Self Hosted"],
      has_api: (repo.topics ?? []).some((t) => t.includes("api") || t.includes("mcp")),
      is_open_source: isOss,
      is_verified: false,
      source_url: repo.html_url,
      keywords: [
        ...(repo.topics ?? []),
        ...(repo.language ? [repo.language.toLowerCase()] : []),
      ],
    });
  }
  return out;
}

async function fetchNpmPackages(query: string): Promise<ImportToolCandidate[]> {
  const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=250`;
  const res = await fetch(url, {
    headers: { "User-Agent": "AiFORALL-Directory-Importer/1.0" },
  });
  if (!res.ok) {
    console.warn(`npm query "${query}" returned ${res.status}`);
    return [];
  }
  const json = (await res.json()) as {
    objects?: Array<{
      package?: {
        name: string;
        description?: string;
        keywords?: string[];
        links?: {
          npm?: string;
          homepage?: string;
          repository?: string;
        };
        publisher?: { username?: string };
      };
    }>;
  };

  const out: ImportToolCandidate[] = [];
  for (const obj of json.objects ?? []) {
    const pkg = obj.package;
    if (!pkg?.name || !pkg.description) continue;
    const targetUrl =
      (pkg.links?.homepage && isValidHttpUrl(pkg.links.homepage)
        ? pkg.links.homepage
        : null) ||
      (pkg.links?.repository && isValidHttpUrl(pkg.links.repository)
        ? pkg.links.repository
        : null) ||
      pkg.links?.npm;

    if (!targetUrl || !isValidHttpUrl(targetUrl)) continue;

    out.push({
      name: pkg.name,
      website_url: targetUrl,
      short_description: pkg.description.slice(0, 220),
      pricing_model: "Open Source",
      company_name: pkg.publisher?.username || "npm community",
      platforms: ["CLI", "API"],
      has_api: true,
      is_open_source: true,
      is_verified: false,
      source_url: pkg.links?.npm || targetUrl,
      keywords: pkg.keywords ?? ["npm", "ai"],
    });
  }
  return out;
}

async function main() {
  console.log("Initializing database...");
  await getLocalDb();

  let totalProcessed = 0;
  let totalImported = 0;
  let totalDuplicates = 0;

  // 1. Hugging Face Spaces (Likes + Trending)
  for (const sort of ["likes", "trendingScore"] as const) {
    console.log(`Fetching Hugging Face Spaces (${sort})...`);
    const items = await fetchHuggingFaceSpaces(sort, 1000);
    const res = await importToolBatch({
      adminId: null,
      items,
      sourceType: "api",
      sourceName: `huggingface-spaces-${sort}`,
      publishImmediately: true,
    });
    totalProcessed += res.totalProcessed;
    totalImported += res.imported;
    totalDuplicates += res.skippedDuplicates;
    console.log(
      `  -> HF (${sort}): processed=${res.totalProcessed}, imported=${res.imported}, duplicates=${res.skippedDuplicates}`
    );
  }

  // 2. GitHub Search API (9 queries)
  for (const q of GITHUB_QUERIES) {
    console.log(`Fetching GitHub (${q})...`);
    const items = await fetchGitHubRepos(q);
    const res = await importToolBatch({
      adminId: null,
      items,
      sourceType: "api",
      sourceName: `github:${q}`,
      publishImmediately: true,
    });
    totalProcessed += res.totalProcessed;
    totalImported += res.imported;
    totalDuplicates += res.skippedDuplicates;
    console.log(
      `  -> GitHub (${q}): processed=${res.totalProcessed}, imported=${res.imported}, duplicates=${res.skippedDuplicates}`
    );
  }

  // 3. Check current count and top up from npm Public Registry if below 2500
  const midCount = await queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM tools");
  console.log(`Current total tools after HF + GitHub: ${midCount?.cnt}`);

  for (const q of NPM_QUERIES) {
    const cur = await queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM tools");
    if (Number(cur?.cnt ?? 0) >= 2600) break;
    console.log(`Fetching npm registry (${q})...`);
    const items = await fetchNpmPackages(q);
    const res = await importToolBatch({
      adminId: null,
      items,
      sourceType: "api",
      sourceName: `npm:${q}`,
      publishImmediately: true,
    });
    totalProcessed += res.totalProcessed;
    totalImported += res.imported;
    totalDuplicates += res.skippedDuplicates;
    console.log(
      `  -> npm (${q}): processed=${res.totalProcessed}, imported=${res.imported}, duplicates=${res.skippedDuplicates}`
    );
  }

  // Final SQL Audit Report
  const summary = await queryOne<Record<string, number>>(`
    SELECT
      (SELECT COUNT(*) FROM tools) AS totalRecords,
      (SELECT COUNT(DISTINCT normalized_url) FROM tools) AS uniqueUrls,
      (SELECT COUNT(*) FROM tools WHERE website_url IS NULL OR website_url = '') AS missingWebsite,
      (SELECT COUNT(*) FROM tools WHERE verification_status = 'pending') AS pendingVerification,
      (SELECT COUNT(*) FROM tools WHERE verification_status = 'verified') AS verifiedTools,
      (SELECT COUNT(*) FROM tools WHERE is_active = 1 AND status = 'published') AS activeTools
  `);

  const catBreakdown = await queryAll<{ name: string; cnt: number }>(`
    SELECT c.name, COUNT(t.id) AS cnt
    FROM categories c
    LEFT JOIN tools t ON t.category_id = c.id
    GROUP BY c.id
    HAVING cnt > 0
    ORDER BY cnt DESC
    LIMIT 30
  `);

  console.log("\n=== AiFORALL 2000+ IMPORT REPORT ===");
  console.log(
    JSON.stringify(
      {
        batchSummary: {
          totalProcessed,
          totalImported,
          totalDuplicates,
        },
        databaseAudit: summary,
        topCategories: catBreakdown,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
