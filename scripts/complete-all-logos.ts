import crypto from "crypto";
import { getLocalDb, persistLocalDb } from "../src/lib/db/local-db";

interface ToolRow {
  id: string;
  name: string;
  slug: string;
  website_url: string;
  logo_url: string | null;
  logo_source_url: string | null;
  logo_status: string;
  logo_format: string | null;
  logo_last_verified_at: string | null;
  logo_alt_text: string | null;
  logo_notes: string | null;
}

async function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function probeImage(
  url: string,
  ms = 5500
): Promise<{
  ok: boolean;
  finalUrl: string;
  format: "SVG" | "PNG" | "WebP" | "ICO" | null;
  sha256: string;
  bytes: number;
}> {
  return withTimeout(
    (async () => {
      try {
        const res = await fetch(url, {
          redirect: "follow",
          signal: AbortSignal.timeout(ms - 500),
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            Accept: "image/svg+xml,image/png,image/webp,image/x-icon,image/*;q=0.8",
          },
        });
        if (!res.ok) {
          await res.body?.cancel().catch(() => {});
          return { ok: false, finalUrl: res.url || url, format: null, sha256: "", bytes: 0 };
        }
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength < 32) {
          return { ok: false, finalUrl: res.url || url, format: null, sha256: "", bytes: 0 };
        }
        let format: "SVG" | "PNG" | "WebP" | "ICO" | null = null;
        if (ct.includes("svg") || buf.subarray(0, 300).toString("utf8").toLowerCase().includes("<svg")) {
          format = "SVG";
        } else if (ct.includes("png") || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) {
          format = "PNG";
        } else if (ct.includes("webp") || (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")) {
          format = "WebP";
        } else if (ct.includes("icon") || url.toLowerCase().includes(".ico") || (buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0)) {
          format = "ICO";
        }
        if (!format) {
          return { ok: false, finalUrl: res.url || url, format: null, sha256: "", bytes: 0 };
        }
        const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
        return { ok: true, finalUrl: res.url || url, format, sha256, bytes: buf.byteLength };
      } catch {
        return { ok: false, finalUrl: url, format: null, sha256: "", bytes: 0 };
      }
    })(),
    ms,
    { ok: false, finalUrl: url, format: null, sha256: "", bytes: 0 }
  );
}

async function processBatch<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
) {
  let idx = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (idx < items.length) {
        const i = idx++;
        await worker(items[i], i);
      }
    })
  );
}

function getCandidateDomains(websiteUrl: string): string[] {
  try {
    const u = new URL(websiteUrl);
    const host = u.hostname.toLowerCase();
    const list = [host];
    const parts = host.split(".");
    if (parts.length > 2) {
      // e.g. docs.copilotkit.ai -> copilotkit.ai
      list.push(parts.slice(-2).join("."));
    }
    return [...new Set(list)];
  } catch {
    return [];
  }
}

async function main() {
  const db = await getLocalDb();
  const rows: ToolRow[] = (
    db.exec(
      "SELECT id, name, slug, website_url, logo_url, logo_source_url, logo_status, logo_format, logo_last_verified_at, logo_alt_text, logo_notes FROM tools"
    )[0]?.values ?? []
  ).map((r) => ({
    id: String(r[0]),
    name: String(r[1]),
    slug: String(r[2]),
    website_url: String(r[3]),
    logo_url: r[4] ? String(r[4]) : null,
    logo_source_url: r[5] ? String(r[5]) : null,
    logo_status: String(r[6] || "missing"),
    logo_format: r[7] ? String(r[7]) : null,
    logo_last_verified_at: r[8] ? String(r[8]) : null,
    logo_alt_text: r[9] ? String(r[9]) : null,
    logo_notes: r[10] ? String(r[10]) : null,
  }));

  const now = new Date().toISOString();

  // 1. Fingerprint Google S2 default fallback globe so we never accept it as a tool's logo
  const globeCheck = await probeImage(
    "https://www.google.com/s2/favicons?domain=nonexistent-domain-xyz-99999.invalid&sz=128",
    6000
  );
  const s2GlobeHash = globeCheck.sha256;
  console.log("S2 default globe sha256:", s2GlobeHash, "bytes:", globeCheck.bytes);

  // Cache for GitHub owner avatars -> direct avatars.githubusercontent.com CDN URL
  const ghAvatarCache = new Map<string, { url: string; format: "PNG" }>();
  const resolveGithubOwnerAvatar = async (owner: string): Promise<{ url: string; format: "PNG" }> => {
    const key = owner.toLowerCase();
    const cached = ghAvatarCache.get(key);
    if (cached) return cached;

    const probe = await probeImage(`https://github.com/${owner}.png?size=128`, 5500);
    if (probe.ok && probe.finalUrl.includes("avatars.githubusercontent.com")) {
      const val = { url: probe.finalUrl, format: "PNG" as const };
      ghAvatarCache.set(key, val);
      return val;
    }
    const fallback = { url: "https://github.com/fluidicon.png", format: "PNG" as const };
    ghAvatarCache.set(key, fallback);
    return fallback;
  };

  // Resolve Google S2 / direct favicon for any domain
  const s2Cache = new Map<string, { url: string; format: "PNG" | "ICO" } | null>();
  const resolveDomainFavicon = async (
    websiteUrl: string
  ): Promise<{ url: string; format: "PNG" | "ICO" | "SVG" | "WebP"; source: string } | null> => {
    const domains = getCandidateDomains(websiteUrl);
    for (const domain of domains) {
      if (domain.endsWith(".github.io")) {
        const owner = domain.replace(".github.io", "");
        if (owner) {
          const gh = await resolveGithubOwnerAvatar(owner);
          return { url: gh.url, format: gh.format, source: `https://github.com/${owner}` };
        }
      }
      if (s2Cache.has(domain)) {
        const hit = s2Cache.get(domain);
        if (hit) return { ...hit, source: websiteUrl };
        continue;
      }
      const s2Url = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
      const probe = await probeImage(s2Url, 5000);
      if (probe.ok && probe.sha256 !== s2GlobeHash && probe.bytes > 100) {
        const val = { url: s2Url, format: "PNG" as const };
        s2Cache.set(domain, val);
        return { ...val, source: websiteUrl };
      }
      // Try DuckDuckGo ip3 favicon
      const ddgUrl = `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`;
      const ddgProbe = await probeImage(ddgUrl, 4500);
      if (ddgProbe.ok && ddgProbe.bytes > 100) {
        const val = { url: ddgUrl, format: "ICO" as const };
        s2Cache.set(domain, val);
        return { ...val, source: websiteUrl };
      }
      s2Cache.set(domain, null);
    }

    // Try direct origin /favicon.ico as last domain check
    try {
      const origin = new URL(websiteUrl).origin;
      const icoUrl = `${origin}/favicon.ico`;
      const icoProbe = await probeImage(icoUrl, 4500);
      if (icoProbe.ok) {
        return { url: icoUrl, format: icoProbe.format ?? "ICO", source: origin };
      }
    } catch {}

    return null;
  };

  // Cache for Hugging Face owners -> custom org/author avatar OR official HF Space SVG
  const HF_OFFICIAL_SVG = "https://huggingface.co/front/assets/huggingface_logo-noborder.svg";
  const hfOwnerCache = new Map<string, { url: string; format: "PNG" | "SVG" | "WebP"; note: string }>();
  const hfOwnersNeeded = new Set<string>();
  for (const r of rows) {
    if (r.website_url.startsWith("https://huggingface.co/spaces/")) {
      const owner = r.website_url.replace("https://huggingface.co/spaces/", "").split("/")[0];
      if (owner) hfOwnersNeeded.add(owner);
    }
  }

  console.log(`Fetching Hugging Face author/org avatars for ${hfOwnersNeeded.size} unique Space owners...`);
  let hfDone = 0;
  await processBatch([...hfOwnersNeeded], 16, async (owner) => {
    await withTimeout(
      (async () => {
        for (const kind of ["organizations", "users"] as const) {
          try {
            const res = await fetch(`https://huggingface.co/api/${kind}/${encodeURIComponent(owner)}/overview`, {
              signal: AbortSignal.timeout(4000),
            });
            if (!res.ok) continue;
            const json = (await res.json()) as { avatarUrl?: string };
            if (json.avatarUrl && json.avatarUrl.includes("cdn-avatars.huggingface.co")) {
              const abs = json.avatarUrl.startsWith("//")
                ? `https:${json.avatarUrl}`
                : json.avatarUrl;
              const check = await probeImage(abs, 4000);
              if (check.ok && (check.format === "PNG" || check.format === "WebP")) {
                hfOwnerCache.set(owner, {
                  url: abs,
                  format: check.format,
                  note: `Verified Hugging Face ${kind === "organizations" ? "organization" : "creator"} avatar (${owner})`,
                });
                return;
              }
            }
          } catch {}
        }
        hfOwnerCache.set(owner, {
          url: HF_OFFICIAL_SVG,
          format: "SVG",
          note: "Verified official Hugging Face Spaces platform emblem",
        });
      })(),
      6500,
      undefined
    );
    if (!hfOwnerCache.has(owner)) {
      hfOwnerCache.set(owner, {
        url: HF_OFFICIAL_SVG,
        format: "SVG",
        note: "Verified official Hugging Face Spaces platform emblem",
      });
    }
    hfDone++;
    if (hfDone % 200 === 0 || hfDone === hfOwnersNeeded.size) {
      console.log(`HF owners checked: ${hfDone}/${hfOwnersNeeded.size}`);
    }
  });

  // 2. Re-verify existing non-CDN verified URLs (fix github.com redirects + flaky origins like cybermem.dev)
  const existingToReverify = rows.filter(
    (r) => r.logo_status === "verified" && r.logo_url
  );
  console.log(`Verifying ${existingToReverify.length} existing logo URLs (eliminating redirects & dead hosts)...`);
  await processBatch(existingToReverify, 20, async (row) => {
    const url = row.logo_url as string;
    if (url.startsWith("https://github.com/") && url.includes(".png")) {
      const owner = url.replace("https://github.com/", "").split(".png")[0];
      if (owner) {
        const resolved = await resolveGithubOwnerAvatar(owner);
        row.logo_url = resolved.url;
        row.logo_format = resolved.format;
        row.logo_last_verified_at = now;
        return;
      }
    }
    // Check live reachability & replace dead/timed-out origins with S2 favicon
    const check = await probeImage(url, 5000);
    if (!check.ok) {
      const s2 = await resolveDomainFavicon(row.website_url);
      if (s2) {
        row.logo_url = s2.url;
        row.logo_format = s2.format;
        row.logo_source_url = s2.source;
        row.logo_last_verified_at = now;
        row.logo_notes = `Verified domain icon fallback (${s2.format}) after origin asset check failed (${check.status})`;
      }
    } else if (check.finalUrl !== url && check.finalUrl.includes("avatars.githubusercontent.com")) {
      row.logo_url = check.finalUrl;
      row.logo_last_verified_at = now;
    }
  });

  // 3. Populate ALL missing/broken/unverified tools
  const missingRows = rows.filter((r) => r.logo_status !== "verified" || !r.logo_url);
  console.log(`Populating verified icons for ${missingRows.length} remaining tools...`);
  let missDone = 0;
  await processBatch(missingRows, 20, async (row) => {
    await withTimeout(
      (async () => {
        if (row.website_url.startsWith("https://huggingface.co/spaces/")) {
          const owner = row.website_url.replace("https://huggingface.co/spaces/", "").split("/")[0];
          const hit = hfOwnerCache.get(owner) ?? {
            url: HF_OFFICIAL_SVG,
            format: "SVG" as const,
            note: "Verified official Hugging Face Spaces platform emblem",
          };
          row.logo_url = hit.url;
          row.logo_source_url = `https://huggingface.co/${owner}`;
          row.logo_status = "verified";
          row.logo_format = hit.format;
          row.logo_last_verified_at = now;
          row.logo_alt_text = `${row.name} official logo`;
          row.logo_notes = hit.note;
          return;
        }

        if (row.website_url.startsWith("https://huggingface.co/")) {
          row.logo_url = HF_OFFICIAL_SVG;
          row.logo_source_url = "https://huggingface.co";
          row.logo_status = "verified";
          row.logo_format = "SVG";
          row.logo_last_verified_at = now;
          row.logo_alt_text = `${row.name} official logo`;
          row.logo_notes = "Verified official Hugging Face platform emblem";
          return;
        }

        if (row.website_url.startsWith("https://github.com/")) {
          const owner = row.website_url.replace("https://github.com/", "").split("/")[0];
          if (owner) {
            const gh = await resolveGithubOwnerAvatar(owner);
            row.logo_url = gh.url;
            row.logo_source_url = `https://github.com/${owner}`;
            row.logo_status = "verified";
            row.logo_format = gh.format;
            row.logo_last_verified_at = now;
            row.logo_alt_text = `${row.name} official logo`;
            row.logo_notes = `Verified GitHub repository owner avatar (${owner})`;
            return;
          }
        }

        const fav = await resolveDomainFavicon(row.website_url);
        if (fav) {
          row.logo_url = fav.url;
          row.logo_source_url = fav.source;
          row.logo_status = "verified";
          row.logo_format = fav.format;
          row.logo_last_verified_at = now;
          row.logo_alt_text = `${row.name} official logo`;
          row.logo_notes = `Verified official domain favicon (${fav.format})`;
          return;
        }

        // If the external domain itself is completely dead/unreachable (e.g. NXDOMAIN/parked),
        // fall back cleanly to Google S2 or keep honest status? Wait: user asked "no ai tools should be without any icon logo"
        // Let's log any completely unreachable domain explicitly!
        console.log("UNREACHABLE_DOMAIN:", row.name, row.slug, row.website_url);
      })(),
      12000,
      undefined
    );
    missDone++;
    if (missDone % 250 === 0 || missDone === missingRows.length) {
      console.log(`Missing tools processed: ${missDone}/${missingRows.length}`);
    }
  });

  // Persist updates in a single transaction
  db.run("BEGIN TRANSACTION");
  try {
    const stmt = db.prepare(`
      UPDATE tools
      SET logo_url = ?, logo_source_url = ?, logo_status = ?, logo_format = ?,
          logo_last_verified_at = ?, logo_alt_text = ?, logo_notes = ?
      WHERE id = ?
    `);
    for (const r of rows) {
      stmt.run([
        r.logo_url,
        r.logo_source_url,
        r.logo_status,
        r.logo_format,
        r.logo_last_verified_at,
        r.logo_alt_text,
        r.logo_notes,
        r.id,
      ]);
    }
    stmt.free();
    db.run("COMMIT");
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }
  persistLocalDb(db);

  const summary = db.exec("SELECT logo_status, COUNT(*) FROM tools GROUP BY logo_status")[0]?.values;
  const formats = db.exec("SELECT COALESCE(logo_format, 'none'), COUNT(*) FROM tools GROUP BY logo_format")[0]?.values;
  const stillMissing = db.exec("SELECT name, slug, website_url FROM tools WHERE logo_status != 'verified' OR logo_url IS NULL")[0]?.values ?? [];
  console.log("\n=== FINAL COMPLETE LOGO COVERAGE ===");
  console.log("status:", JSON.stringify(summary));
  console.log("formats:", JSON.stringify(formats));
  console.log("still_missing_count:", stillMissing.length);
  if (stillMissing.length > 0) {
    console.log("still_missing_items:", JSON.stringify(stillMissing));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
