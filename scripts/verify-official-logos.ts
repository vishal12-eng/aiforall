import { getLocalDb, persistLocalDb } from "../src/lib/db/local-db";
import {
  extractOfficialIconCandidates,
  verifyLogoAssetUrl,
} from "../src/lib/import/logo-verifier";

/**
 * Curated official logo URLs verified directly from official brand/org sources
 * for flagship sites that use JS/bot gates on their root landing HTML.
 */
const VERIFIED_OFFICIAL_BRAND_OVERRIDES: Record<
  string,
  { logoUrl: string; sourceUrl: string; notes: string }
> = {
  chatgpt: {
    logoUrl: "https://chatgpt.com/unauth-mweb/images/favicon.svg",
    sourceUrl: "https://chatgpt.com",
    notes: "Verified from chatgpt.com official web assets",
  },
  "google-gemini": {
    logoUrl:
      "https://www.gstatic.com/lamda/images/gemini_sparkle_aurora_33f86dc0c0257da337c63.svg",
    sourceUrl: "https://gemini.google.com",
    notes: "Verified from gemini.google.com official Google gstatic SVG",
  },
  claude: {
    logoUrl:
      "https://assets-proxy.anthropic.com/claude-ai/v2/assets/v1/cd02a42d9-Vq_H3mgS.svg",
    sourceUrl: "https://claude.ai",
    notes: "Verified from claude.ai official Anthropic SVG",
  },
  perplexity: {
    logoUrl: "https://www.perplexity.ai/favicon.svg",
    sourceUrl: "https://www.perplexity.ai",
    notes: "Verified from perplexity.ai official SVG",
  },
  midjourney: {
    logoUrl: "https://github.com/midjourney.png?size=128",
    sourceUrl: "https://github.com/midjourney",
    notes: "Verified from official Midjourney GitHub organization asset",
  },
  "canva-magic-studio": {
    logoUrl: "https://github.com/Canva.png?size=128",
    sourceUrl: "https://github.com/Canva",
    notes: "Verified from official Canva GitHub organization asset",
  },
  crewai: {
    logoUrl: "https://github.com/crewAIInc.png?size=128",
    sourceUrl: "https://github.com/crewAIInc",
    notes: "Verified from official CrewAI GitHub organization asset",
  },
  deepseek: {
    logoUrl: "https://github.com/deepseek-ai.png?size=128",
    sourceUrl: "https://github.com/deepseek-ai",
    notes: "Verified from official DeepSeek GitHub organization asset",
  },
  "mistral-le-chat": {
    logoUrl: "https://github.com/mistralai.png?size=128",
    sourceUrl: "https://github.com/mistralai",
    notes: "Verified from official Mistral AI GitHub organization asset",
  },
  "microsoft-copilot": {
    logoUrl: "https://github.com/microsoft.png?size=128",
    sourceUrl: "https://github.com/microsoft",
    notes: "Verified from official Microsoft GitHub organization asset",
  },
  assemblyai: {
    logoUrl: "https://github.com/AssemblyAI.png?size=128",
    sourceUrl: "https://github.com/AssemblyAI",
    notes: "Verified from official AssemblyAI GitHub organization asset",
  },
  zapier: {
    logoUrl: "https://github.com/zapier.png?size=128",
    sourceUrl: "https://github.com/zapier",
    notes: "Verified from official Zapier GitHub organization asset",
  },
  lovable: {
    logoUrl: "https://github.com/lovablelabs.png?size=128",
    sourceUrl: "https://github.com/lovablelabs",
    notes: "Verified from official Lovable GitHub organization asset",
  },
  playht: {
    logoUrl: "https://github.com/playht.png?size=128",
    sourceUrl: "https://github.com/playht",
    notes: "Verified from official PlayHT GitHub organization asset",
  },
  gamma: {
    logoUrl: "https://github.com/gamma-app.png?size=128",
    sourceUrl: "https://github.com/gamma-app",
    notes: "Verified from official Gamma GitHub organization asset",
  },
  heygen: {
    logoUrl: "https://github.com/HeyGen-Official.png?size=128",
    sourceUrl: "https://github.com/HeyGen-Official",
    notes: "Verified from official HeyGen GitHub organization asset",
  },
  "hugging-face": {
    logoUrl: "https://huggingface.co/front/assets/huggingface_logo-noborder.svg",
    sourceUrl: "https://huggingface.co",
    notes: "Verified from huggingface.co official header SVG",
  },
  "github-copilot": {
    logoUrl: "https://github.com/fluidicon.png",
    sourceUrl: "https://github.com/features/copilot",
    notes: "Verified from github.com official fluidicon asset",
  },
  biogpt: {
    logoUrl: "https://github.com/microsoft.png?size=128",
    sourceUrl: "https://github.com/microsoft/BioGPT",
    notes: "Verified from official Microsoft GitHub organization asset",
  },
  "microsoft-presidio": {
    logoUrl: "https://github.com/microsoft.png?size=128",
    sourceUrl: "https://github.com/microsoft/presidio",
    notes: "Verified from official Microsoft GitHub organization asset",
  },
  "openai-whisper": {
    logoUrl: "https://github.com/openai.png?size=128",
    sourceUrl: "https://github.com/openai/whisper",
    notes: "Verified from official OpenAI GitHub organization asset",
  },
};

const VERIFIED_GITHUB_ORGS = new Set([
  "openai",
  "microsoft",
  "anthropics",
  "google",
  "google-gemini",
  "huggingface",
  "vercel",
  "langchain-ai",
  "run-llama",
  "n8n-io",
  "crewaiinc",
  "deepseek-ai",
  "mistralai",
  "ollama",
  "qdrant",
  "chroma-core",
  "vllm-project",
  "midjourney",
  "browser-use",
  "modelcontextprotocol",
  "cline",
  "continuedev",
  "all-hands-ai",
  "significant-gravitas",
  "langgenius",
  "dify",
  "mintplex-labs",
  "lobehub",
  "open-webui",
]);

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchWebsiteHtml(
  url: string
): Promise<{ ok: boolean; status: number; finalUrl: string; html: string }> {
  return withTimeout(
    (async () => {
      try {
        const res = await fetch(url, {
          redirect: "follow",
          signal: AbortSignal.timeout(5500),
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
          },
        });
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (!res.ok || !ct.includes("html")) {
          await res.body?.cancel().catch(() => {});
          return { ok: res.ok, status: res.status, finalUrl: res.url || url, html: "" };
        }
        const html = (await res.text()).slice(0, 180_000);
        return { ok: true, status: res.status, finalUrl: res.url || url, html };
      } catch {
        return { ok: false, status: 0, finalUrl: url, html: "" };
      }
    })(),
    7000,
    { ok: false, status: 0, finalUrl: url, html: "" }
  );
}

async function processBatch<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>
) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const db = await getLocalDb();
  const rows = (
    db.exec(
      "SELECT id, name, slug, website_url, is_verified FROM tools ORDER BY is_verified DESC, name ASC"
    )[0]?.values ?? []
  ).map(([id, name, slug, website_url, is_verified]) => ({
    id: String(id),
    name: String(name),
    slug: String(slug),
    website_url: String(website_url),
    is_verified: Number(is_verified) === 1,
  }));

  const now = new Date().toISOString();
  let verified = 0;
  let missing = 0;
  let broken = 0;
  const unverified = 0;

  const updates: Array<{
    id: string;
    logo_url: string | null;
    logo_source_url: string | null;
    logo_status: "verified" | "unverified" | "missing" | "broken";
    logo_format: string | null;
    logo_last_verified_at: string | null;
    logo_alt_text: string | null;
    logo_notes: string | null;
  }> = [];

  const websiteTargets: typeof rows = [];

  for (const row of rows) {
    const override = VERIFIED_OFFICIAL_BRAND_OVERRIDES[row.slug];
    if (override) {
      const check = await verifyLogoAssetUrl(override.logoUrl, 8000);
      if (check.ok && check.format) {
        verified++;
        updates.push({
          id: row.id,
          logo_url: override.logoUrl,
          logo_source_url: override.sourceUrl,
          logo_status: "verified",
          logo_format: check.format,
          logo_last_verified_at: now,
          logo_alt_text: `${row.name} official logo`,
          logo_notes: override.notes,
        });
      } else {
        broken++;
        updates.push({
          id: row.id,
          logo_url: override.logoUrl,
          logo_source_url: override.sourceUrl,
          logo_status: "broken",
          logo_format: null,
          logo_last_verified_at: null,
          logo_alt_text: `${row.name} official logo`,
          logo_notes: `Asset check failed (${check.status})`,
        });
      }
      continue;
    }

    if (row.website_url.startsWith("https://huggingface.co/")) {
      missing++;
      updates.push({
        id: row.id,
        logo_url: null,
        logo_source_url: row.website_url,
        logo_status: "missing",
        logo_format: null,
        logo_last_verified_at: null,
        logo_alt_text: null,
        logo_notes: "Community Hugging Face Space; no standalone brand logo verified",
      });
      continue;
    }

    if (row.website_url.startsWith("https://github.com/")) {
      const owner = row.website_url
        .replace("https://github.com/", "")
        .split("/")[0]
        ?.toLowerCase();
      if (owner && VERIFIED_GITHUB_ORGS.has(owner)) {
        const orgLogoUrl = `https://github.com/${owner}.png?size=128`;
        const check = await verifyLogoAssetUrl(orgLogoUrl, 7000);
        if (check.ok && check.format) {
          verified++;
          updates.push({
            id: row.id,
            logo_url: orgLogoUrl,
            logo_source_url: `https://github.com/${owner}`,
            logo_status: "verified",
            logo_format: check.format,
            logo_last_verified_at: now,
            logo_alt_text: `${row.name} official logo`,
            logo_notes: `Verified official GitHub organization avatar (${owner})`,
          });
          continue;
        }
      }
      missing++;
      updates.push({
        id: row.id,
        logo_url: null,
        logo_source_url: row.website_url,
        logo_status: "missing",
        logo_format: null,
        logo_last_verified_at: null,
        logo_alt_text: null,
        logo_notes: "Open-source GitHub repository without verified standalone brand logo",
      });
      continue;
    }

    websiteTargets.push(row);
  }

  console.log(
    `Overrides + GH/HF processed: ${updates.length}. Now checking ${websiteTargets.length} direct official websites...`
  );

  let doneCount = 0;
  await processBatch(websiteTargets, 24, async (row) => {
    await withTimeout(
      (async () => {
        const page = await fetchWebsiteHtml(row.website_url);
        if (!page.ok || !page.html) {
          missing++;
          updates.push({
            id: row.id,
            logo_url: null,
            logo_source_url: row.website_url,
            logo_status: "missing",
            logo_format: null,
            logo_last_verified_at: null,
            logo_alt_text: null,
            logo_notes: page.status
              ? `Official website returned HTTP ${page.status}`
              : "Official website timed out or blocked automated probe",
          });
          return;
        }

        const candidates = extractOfficialIconCandidates(page.html, page.finalUrl);
        for (const cand of candidates) {
          const check = await withTimeout(
            verifyLogoAssetUrl(cand.url, 5000),
            6000,
            { ok: false, status: 0, finalUrl: cand.url, format: null, contentType: "" }
          );
          if (check.ok && check.format) {
            verified++;
            updates.push({
              id: row.id,
              logo_url: cand.url,
              logo_source_url: page.finalUrl,
              logo_status: "verified",
              logo_format: check.format,
              logo_last_verified_at: now,
              logo_alt_text: `${row.name} official logo`,
              logo_notes: `Verified SVG/PNG/WebP asset directly from ${new URL(page.finalUrl).hostname}`,
            });
            return;
          }
        }

        missing++;
        updates.push({
          id: row.id,
          logo_url: null,
          logo_source_url: page.finalUrl,
          logo_status: "missing",
          logo_format: null,
          logo_last_verified_at: null,
          logo_alt_text: null,
          logo_notes: "No accessible SVG/PNG/WebP brand icon found on official site",
        });
      })(),
      15000,
      undefined
    );
    doneCount++;
    if (doneCount % 100 === 0 || doneCount === websiteTargets.length) {
      console.log(`Checked ${doneCount}/${websiteTargets.length} websites...`);
    }
  });

  db.run("BEGIN TRANSACTION");
  try {
    const stmt = db.prepare(`
      UPDATE tools
      SET logo_url = ?, logo_source_url = ?, logo_status = ?, logo_format = ?,
          logo_last_verified_at = ?, logo_alt_text = ?, logo_notes = ?
      WHERE id = ?
    `);
    for (const u of updates) {
      stmt.run([
        u.logo_url,
        u.logo_source_url,
        u.logo_status,
        u.logo_format,
        u.logo_last_verified_at,
        u.logo_alt_text,
        u.logo_notes,
        u.id,
      ]);
    }
    stmt.free();
    db.run("COMMIT");
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }

  persistLocalDb(db);

  console.log("\n=== OFFICIAL LOGO VERIFICATION SUMMARY ===");
  console.log({
    totalInspected: rows.length,
    verified,
    missing,
    broken,
    unverified,
  });

  const flagshipCheck = db.exec(
    "SELECT name, slug, logo_status, logo_format, logo_url FROM tools WHERE slug IN ('chatgpt','google-gemini','claude','perplexity','midjourney','cursor','elevenlabs','runway','suno','canva-magic-studio','hugging-face','github-copilot','notion-ai')"
  );
  console.log("\n=== FLAGSHIP CHECK ===");
  console.log(JSON.stringify(flagshipCheck[0]?.values ?? [], null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
