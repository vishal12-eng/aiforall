/**
 * Shared Official Brand Logo Verification Helpers.
 * Strictly inspects official websites & brand asset URLs (SVG, PNG, WebP).
 * Never generates, redraws, recolors, or substitutes unverified logos.
 */

export interface VerifiedAssetCheck {
  ok: boolean;
  status: number;
  finalUrl: string;
  format: "SVG" | "PNG" | "WebP" | null;
  contentType: string;
}

const IMAGE_FORMATS: Array<{ match: string; format: "SVG" | "PNG" | "WebP" }> = [
  { match: "image/svg+xml", format: "SVG" },
  { match: "image/png", format: "PNG" },
  { match: "image/webp", format: "WebP" },
];

export function inferFormatFromUrl(url: string): "SVG" | "PNG" | "WebP" | null {
  const clean = url.split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".svg")) return "SVG";
  if (clean.endsWith(".png")) return "PNG";
  if (clean.endsWith(".webp")) return "WebP";
  return null;
}

/**
 * Verifies that an image URL responds 200 OK with SVG, PNG, or WebP image content.
 */
export async function verifyLogoAssetUrl(
  url: string,
  timeoutMs = 7000
): Promise<VerifiedAssetCheck> {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "image/svg+xml,image/png,image/webp,*/*;q=0.5",
      },
    });
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const matched = IMAGE_FORMATS.find((f) => ct.includes(f.match));
    let format: "SVG" | "PNG" | "WebP" | null = matched?.format ?? null;

    if (!format && ct.includes("application/octet-stream")) {
      format = inferFormatFromUrl(res.url);
    }

    if (!res.ok || !format) {
      return {
        ok: false,
        status: res.status,
        finalUrl: res.url || url,
        format: null,
        contentType: ct,
      };
    }

    // Consume minimal body / inspect SVG safety
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 32) {
      return {
        ok: false,
        status: res.status,
        finalUrl: res.url,
        format: null,
        contentType: ct,
      };
    }

    if (format === "SVG") {
      const text = Buffer.from(buf).toString("utf8", 0, Math.min(buf.byteLength, 2048));
      if (!text.toLowerCase().includes("<svg")) {
        return {
          ok: false,
          status: res.status,
          finalUrl: res.url,
          format: null,
          contentType: ct,
        };
      }
    }

    return {
      ok: true,
      status: res.status,
      finalUrl: res.url || url,
      format,
      contentType: ct,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      finalUrl: url,
      format: null,
      contentType: "",
    };
  }
}

function getAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i"
  );
  const m = tag.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? null) : null;
}

/**
 * Extracts official SVG / PNG / WebP brand icon links from an official website's HTML.
 * Ignores platform host icons like github.githubassets.com and .ico-only icons.
 */
export function extractOfficialIconCandidates(
  html: string,
  baseUrl: string
): Array<{ url: string; score: number }> {
  const candidates: Array<{ url: string; score: number }> = [];
  const seen = new Set<string>();
  const linkRe = /<link\b[^>]*>/gi;
  let m: RegExpExecArray | null;

  while ((m = linkRe.exec(html)) !== null) {
    const tag = m[0];
    const rel = (getAttr(tag, "rel") || "").toLowerCase();
    const href = getAttr(tag, "href");
    if (!href) continue;
    if (
      !rel.includes("icon") &&
      rel !== "apple-touch-icon" &&
      rel !== "apple-touch-icon-precomposed"
    ) {
      continue;
    }

    try {
      const abs = new URL(href, baseUrl).toString();
      if (!abs.startsWith("https://") && !abs.startsWith("http://")) continue;
      if (abs.includes("github.githubassets.com")) continue;
      if (abs.includes("huggingface.co/front/")) continue;
      if (seen.has(abs)) continue;
      seen.add(abs);

      const type = (getAttr(tag, "type") || "").toLowerCase();
      const lower = abs.toLowerCase();
      if (lower.includes(".ico") || type.includes("x-icon")) continue;

      let score = 10;
      if (lower.includes(".svg") || type.includes("svg")) score = 100;
      else if (rel.includes("apple-touch-icon")) score = 85;
      else if (lower.includes(".png") || type.includes("png")) score = 75;
      else if (lower.includes(".webp") || type.includes("webp")) score = 70;

      const sizes = getAttr(tag, "sizes") || "";
      if (sizes.includes("512") || sizes.includes("192") || sizes.includes("180")) {
        score += 10;
      }
      candidates.push({ url: abs, score });
    } catch {
      // ignore invalid URLs
    }
  }

  // Conventional high-res brand icon paths on the official origin
  try {
    const origin = new URL(baseUrl).origin;
    for (const [suffix, score] of [
      ["/favicon.svg", 60],
      ["/icon.svg", 58],
      ["/apple-touch-icon.png", 50],
      ["/icon.png", 45],
    ] as const) {
      const candidate = `${origin}${suffix}`;
      if (!seen.has(candidate)) {
        seen.add(candidate);
        candidates.push({ url: candidate, score });
      }
    }
  } catch {
    // ignore
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 6);
}
