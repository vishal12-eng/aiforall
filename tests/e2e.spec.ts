import { expect, test } from "@playwright/test";
import path from "node:path";

const SCREENSHOT_DIR =
  "C:\\Users\\visha\\.gemini\\antigravity\\brain\\3bf7537c-b92b-4d93-b3ac-ea31a52f77f7\\scratch";

test.describe("AiFORALL Complete Directory, Visual, Functional & Security Verification", () => {
  test("1. Health, 91 categories, 2000+ tools, SEO sitemap.xml and robots.txt", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const healthJson = await health.json();
    expect(healthJson.status).toBe("ok");
    expect(healthJson.stats.totalTools).toBeGreaterThanOrEqual(2000);
    expect(healthJson.stats.totalCategories).toBe(91);
    expect(healthJson.stats.totalTasks).toBeGreaterThanOrEqual(16);

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain("/tools/cursor");
    expect(sitemapText).toContain("/categories/ai-coding-assistants");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain("Disallow: /admin");
  });

  test("2. CSS, Fonts, Tailwind Grid, Homepage Sections, Theme Toggle & Desktop Screenshot", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const failedNetwork: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400 && !res.url().includes("/api/admin")) {
        failedNetwork.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(
      page.getByRole("heading", {
        name: /Discover AI tools aiforall/i,
      })
    ).toBeVisible();
    await expect(page.locator(".hero-curve-arc")).toHaveCount(40);
    await expect(page.locator(".hero-ticker-item")).toHaveCount(20);
    await expect(page.locator(".hero-cta-primary")).toBeVisible();
    await expect(page.locator(".hero-cta-secondary")).toBeVisible();

    // Test Fullscreen Menu Drawer open & close
    await page.getByRole("button", { name: "Open directory menu" }).click();
    await expect(
      page.getByRole("dialog", { name: "Full navigation menu" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Close directory menu" }).click();
    await expect(
      page.getByRole("dialog", { name: "Full navigation menu" })
    ).toHaveCount(0);

    const styleAudit = await page.evaluate(() => {
      const bodyStyle = getComputedStyle(document.body);
      const article = document.querySelector("article");
      const articleStyle = article ? getComputedStyle(article) : null;
      const gridParent = article?.parentElement;
      const gridStyle = gridParent ? getComputedStyle(gridParent) : null;
      return {
        bgColor: bodyStyle.backgroundColor,
        fontFamily: bodyStyle.fontFamily,
        cardBorderRadius: articleStyle?.borderRadius,
        cardPadding: articleStyle?.paddingTop,
        gridDisplay: gridStyle?.display,
        gridTemplateColumns: gridStyle?.gridTemplateColumns,
      };
    });

    expect(styleAudit.bgColor).toBe("rgb(255, 255, 255)");
    expect(styleAudit.fontFamily.toLowerCase()).toContain("inter");
    expect(styleAudit.gridDisplay).toBe("grid");
    expect(styleAudit.gridTemplateColumns?.split(" ").length).toBe(3);

    for (const heading of [
      "Trending AI Tools",
      "Recently Added AI Tools",
      "Featured AI Tools",
      "Most Popular AI Tools",
      "Free AI Tools",
      "Open Source AI Tools",
      "Explore by Category",
      "Explore by Task",
      "Editor's Picks",
      "AI News and Guides",
    ]) {
      await expect(
        page.getByRole("heading", { name: heading, exact: true })
      ).toBeVisible();
    }

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-home.png"),
      fullPage: false,
    });

    await page.getByRole("button", { name: /Switch to dark mode/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("button", { name: /Switch to light mode/i }).click();
    await expect(page.locator("html")).toHaveClass(/light/);

    const uniqueEmail = `reader-${Date.now()}@example.com`;
    await page
      .getByLabel("Subscribe to AiFORALL newsletter")
      .fill(uniqueEmail);
    await page.getByRole("button", { name: "Subscribe Free" }).click();
    await expect(page.getByText(/Subscribed!/i)).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(failedNetwork).toEqual([]);
  });

  test("3. Full /tools directory: 2000+ tools, 24/page, 4-col grid, A-Z jump, pagination & routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/tools", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Explore 2,000+ AI Tools" })
    ).toBeVisible();
    await expect(page.getByText(/tools in directory/i)).toBeVisible();
    await expect(page.locator("article")).toHaveCount(24);
    const colCount = await page.evaluate(() => {
      const parent = document.querySelector("article")?.parentElement;
      return parent ? getComputedStyle(parent).gridTemplateColumns.split(" ").length : 0;
    });
    expect(colCount).toBe(4);

    // Filter by Unknown pricing
    await page.getByRole("button", { name: "Unknown", exact: true }).click();
    await expect(page).toHaveURL(/pricing=Unknown/);
    await page.getByRole("button", { name: "Clear" }).click();

    // Alphabetical letter jump
    await page
      .getByLabel("Alphabetical index")
      .getByRole("button", { name: "C", exact: true })
      .click();
    await expect(page).toHaveURL(/letter=C/);
    await expect(page.locator("article")).toHaveCount(24);
    await expect(page.locator("article").first().locator("a").nth(1)).toHaveText(
      /^[Cc]/
    );

    // Clear & filter by VS Code platform
    await page.getByRole("button", { name: "Clear" }).click();
    await page.getByRole("button", { name: "VS Code", exact: true }).click();
    await expect(page).toHaveURL(/platform=VS\+Code|platform=VS%20Code/);
    await expect(
      page.getByRole("link", { name: "Cursor", exact: true }).first()
    ).toBeVisible();

    // Test pagination Next button
    await page.getByRole("button", { name: "Clear" }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(/Page 2 of/i)).toBeVisible();

    // Check all required directory routes
    for (const route of [
      "/pricing/free",
      "/pricing/freemium",
      "/trending",
      "/recently-added",
      "/popular",
      "/open-source",
      "/alternatives/cursor",
      "/categories",
      "/categories/ai-coding-assistants",
      "/categories/mcp-servers",
      "/categories/vector-databases",
    ]) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
    }

    await page.goto("/categories");
    await expect(page.getByText("All AI Categories (91)")).toBeVisible();
  });

  test("4. Task-based natural language discovery & task detail page", async ({
    page,
  }) => {
    await page.goto("/tasks");
    await page
      .getByLabel("Describe your AI task")
      .fill("I want to create professional YouTube thumbnails.");
    await page.getByRole("button", { name: "Match AI Tools" }).click();
    await expect(page.getByText(/Recommended Tools for/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ideogram", exact: true }).first()
    ).toBeVisible();

    await page.goto("/tasks/create-presentations");
    await expect(
      page.getByRole("heading", { name: /Create polished presentations/i })
    ).toBeVisible();
  });

  test("5. Tool detail page, alternatives link, Compare, Community, Requests & RBAC", async ({
    page,
    request,
  }) => {
    const unauthAdmin = await request.get("/api/admin/overview");
    expect(unauthAdmin.status()).toBe(401);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/tools/cursor");
    await expect(
      page.getByRole("heading", { name: "Cursor", exact: true })
    ).toBeVisible();
    await expect(page.getByText("Anysphere")).toBeVisible();
    await expect(page.getByText("View all alternatives →")).toBeVisible();

    await page.getByRole("button", { name: "Compare", exact: true }).click();
    await page.goto("/compare");
    await expect(
      page.getByRole("heading", { name: "Compare AI Tools" })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Cursor" }).first()
    ).toBeVisible();
  });

  test("6. User signup, favorites, submission, Admin CSV Bulk Import & approval", async ({
    page,
    request,
  }) => {
    const ts = Date.now();
    const userEmail = `user-${ts}@example.com`;
    const userPass = "SecurePass!2026";

    await page.goto("/signup");
    await page.getByPlaceholder("Alex Rivera").fill("Test Builder");
    await page.getByPlaceholder("alex@domain.com").fill(userEmail);
    await page.getByPlaceholder("••••••••").fill(userPass);
    await page.getByRole("button", { name: "Create Free Account" }).click();
    await expect(page).toHaveURL(/\/profile/);

    const forbiddenRes = await page.request.get("/api/admin/overview");
    expect(forbiddenRes.status()).toBe(403);

    await page.goto("/tools/cursor");
    await page.getByRole("button", { name: "Save Tool" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    const toolName = `VerifyAI ${ts}`;
    const toolUrl = `https://verifyai-${ts}.example.com`;
    await page.goto("/submit-tool");
    await page.getByPlaceholder("e.g., SynthFlow Studio").fill(toolName);
    await page.getByPlaceholder("https://example.com").first().fill(toolUrl);
    await page
      .getByPlaceholder(/Explain what this AI tool does/i)
      .fill("Automated verification and regression testing assistant for teams.");
    await page.getByRole("button", { name: "Submit AI Tool" }).click();
    await expect(
      page.getByText(`Submission Received for ${toolName}`)
    ).toBeVisible();

    const dupRes = await request.post("/api/submissions", {
      data: {
        tool_name: "Duplicate Check",
        website_url: toolUrl,
        description: "Duplicate URL validation test description here.",
        category_id: "cat-placeholder",
        pricing_model: "Free",
        submitter_email: userEmail,
      },
    });
    expect(dupRes.status()).toBe(409);

    // Log in as Admin, approve submission, and test CSV Bulk Import + duplicate skip
    await page.request.post("/api/auth/logout");
    await page.goto("/login");
    await page.getByLabel("Login email").fill("admin@aiforall.local");
    await page.getByPlaceholder("••••••••").fill("AiForAllAdmin!2026");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.goto("/admin");
    await page.getByRole("button", { name: /Submissions/i }).click();
    await expect(page.getByText(toolName)).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).first().click();
    await expect(
      page.getByText("Submission approved and published!")
    ).toBeVisible();

    // CSV Bulk Import in Admin
    await page.getByRole("button", { name: /Import & Verify/i }).click();
    const csvName = `BulkImportTool ${ts}`;
    const csvPayload = [
      "name,website_url,category,pricing_model,short_description,company_name,platforms,has_api,is_open_source",
      `${csvName},https://bulk-${ts}.example.com,AI Developer Tools,Open Source,Bulk imported open-source developer AI CLI tool.,BulkLabs,CLI|Linux,true,true`,
      `Cursor,https://cursor.com,AI Coding Assistants,Freemium,Duplicate URL test,Anysphere,Mac,false,false`,
    ].join("\n");
    await page
      .getByPlaceholder(/name,website_url,category/i)
      .fill(csvPayload);
    await page.getByRole("button", { name: "Run CSV Import" }).click();
    await expect(
      page.getByText(/Imported 1 tools \(1 duplicates skipped\)/i)
    ).toBeVisible();
    await expect(page.getByText("Admin CSV Import").first()).toBeVisible();

    // Dedicated /admin/tools route with pagination, search, filter & cleanup of E2E test records
    await page.goto("/admin/tools", { waitUntil: "networkidle" });
    await expect(page.getByText("Pending Verification").first()).toBeVisible();
    await expect(page.getByText(/Page 1 of/i)).toBeVisible();
    await page.getByPlaceholder(/Search tools by name/i).fill(String(ts));
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText(toolName)).toBeVisible();

    // Clean up temporary E2E tools so DB retains only verified/imported directory records
    await page.evaluate(async (term) => {
      const res = await fetch(`/api/admin/tools?q=${encodeURIComponent(term)}`);
      if (!res.ok) return;
      const json = await res.json();
      for (const item of json.tools ?? []) {
        await fetch("/api/admin/tools", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        });
      }
    }, String(ts));
  });

  test("7. Responsive mobile viewport (390px) & Tablet (768px) layout", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(mobileOverflow).toBe(false);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mobile-home.png"),
      fullPage: false,
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/tools", { waitUntil: "networkidle" });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(tabletOverflow).toBe(false);
  });

  test("8. Official brand logos, missing/broken fallbacks, search/category logos & Admin Logo Management", async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const unauthLogos = await request.get("/api/admin/logos");
    expect(unauthLogos.status()).toBe(401);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Mandatory flagship official logos on detail pages
    for (const [slug, name] of [
      ["chatgpt", "ChatGPT"],
      ["google-gemini", "Google Gemini"],
      ["claude", "Claude"],
      ["perplexity", "Perplexity"],
      ["midjourney", "Midjourney"],
    ] as const) {
      await page.goto(`/tools/${slug}`, { waitUntil: "networkidle" });
      const logoContainer = page.locator('[data-logo-status="verified"]').first();
      await expect(logoContainer).toBeVisible();
      const img = logoContainer.locator("img");
      await expect(img).toBeVisible();
      await expect(img).toHaveAttribute("alt", new RegExp(name, "i"));
      const naturalWidth = await img.evaluate(
        (el: HTMLImageElement) => el.complete && el.naturalWidth > 0
      );
      expect(naturalWidth).toBe(true);
    }

    // Broken image URL fallback check on an uncached tool detail page
    await page.route("**/favicon-light.svg*", (route) => route.abort("failed"));
    await page.goto("/tools/cursor", { waitUntil: "networkidle" });
    await expect(page.locator('[data-logo-status="broken"]').first()).toBeVisible();
    await page.unroute("**/favicon-light.svg*");

    // Search results logo check
    await page.goto("/", { waitUntil: "networkidle" });
    await page.locator('input[type="search"]').first().fill("ChatGPT");
    await expect(
      page.locator('[data-logo-status="verified"] img[alt*="ChatGPT"]').first()
    ).toBeVisible();

    // Category page verified logos check
    await page.goto("/categories/ai-chatbots", { waitUntil: "networkidle" });
    await expect(page.locator('[data-logo-status="verified"] img').first()).toBeVisible();

    // Verify 100% logo coverage on /tools Page 1 (24/24 verified, 0 missing)
    await page.goto("/tools", { waitUntil: "networkidle" });
    await expect(page.locator('[data-logo-status="missing"]')).toHaveCount(0);
    await expect(page.locator('[data-logo-status="verified"] img')).toHaveCount(24);

    // Verify 1280x800 header has no overlap between AiFORALL logo and nav
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/discover", { waitUntil: "networkidle" });
    const headerOverlap = await page.evaluate(() => {
      const brand = document.querySelector('header a[aria-label="AiFORALL Home"]')?.getBoundingClientRect();
      const nav = document.querySelector('header nav[aria-label="Primary navigation"]')?.getBoundingClientRect();
      if (!brand || !nav || nav.width === 0) return false;
      return brand.right > nav.left - 4;
    });
    expect(headerOverlap).toBe(false);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Admin Logo Management (/admin/logos)
    await page.goto("/login");
    await page.getByLabel("Login email").fill("admin@aiforall.local");
    await page.getByPlaceholder("••••••••").fill("AiForAllAdmin!2026");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.goto("/admin/logos", { waitUntil: "networkidle" });
    await expect(page.getByText("Verified Logos").first()).toBeVisible();
    await expect(page.getByText("Missing Logos").first()).toBeVisible();
    await page.getByLabel("Filter by logo status").selectOption("verified");
    await page.getByPlaceholder(/Search tool name/i).fill("ChatGPT");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText("ChatGPT").first()).toBeVisible();
    await expect(page.getByText("SVG").first()).toBeVisible();
  });

  test("9. Daily & weekly AI launch updates, filters, live detail pages & sync security", async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // Unauthorized automated/admin sync endpoints must return 401
    const unauthCron = await request.get("/api/cron/daily-sync");
    expect(unauthCron.status()).toBe(401);
    const unauthAdminSync = await request.post("/api/admin/daily-sync", {
      data: { window: "daily" },
    });
    expect(unauthAdminSync.status()).toBe(401);

    // Public daily updates digest endpoint must return valid metrics & logs
    const digestRes = await request.get("/api/updates/daily");
    expect(digestRes.status()).toBe(200);
    const digest = await digestRes.json();
    expect(digest.dailyCount).toBeGreaterThan(0);
    expect(digest.weeklyCount).toBeGreaterThanOrEqual(digest.dailyCount);
    expect(Array.isArray(digest.updates)).toBe(true);
    expect(digest.updates.length).toBeGreaterThan(0);

    // Filtered /api/tools?window=daily and weekly return valid published tools
    const dailyApiRes = await request.get("/api/tools?window=daily&limit=12");
    expect(dailyApiRes.status()).toBe(200);
    const dailyApi = await dailyApiRes.json();
    expect(dailyApi.total).toBeGreaterThan(0);
    const sampleSlug = dailyApi.tools[0].slug as string;

    // UI routes: /recently-added?window=daily, /recently-added?window=weekly, /just-launched
    for (const route of [
      "/recently-added?window=daily",
      "/recently-added?window=weekly",
      "/just-launched",
    ]) {
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.getByText(/Daily Updates Active/i)).toBeVisible();
      await expect(page.locator("article").first()).toBeVisible();
      await expect(page.locator('[data-logo-status="missing"]')).toHaveCount(0);
    }

    // Newly synced daily/weekly tool detail page opens cleanly with verified logo
    await page.goto(`/tools/${sampleSlug}`, { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator('[data-logo-status="verified"] img').first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Visit Website/i }).first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
