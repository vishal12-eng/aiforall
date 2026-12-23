import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import { getAuthSecret } from "@/lib/env";
import { SEED_CATEGORIES, SEED_GUIDES, SEED_TASKS, SEED_TOOLS } from "@/lib/seed-data";

const BUNDLED_DB_FILE = path.join(process.cwd(), "data", "aiforall.db");
const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DB_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "aiforall-data")
  : path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "aiforall.db");

interface GlobalDbState {
  dbPromise?: Promise<Database>;
  dbInstance?: Database;
}

const globalState = globalThis as unknown as { __aiforallDb?: GlobalDbState };
if (!globalState.__aiforallDb) {
  globalState.__aiforallDb = {};
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, originalHash] = stored.split(":");
  if (!salt || !originalHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHash, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export interface SessionPayload {
  userId: string;
  email: string;
  role: "user" | "admin";
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const data = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(data)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function createSchema(db: Database) {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      is_suspended INTEGER NOT NULL DEFAULT 0,
      bio TEXT NOT NULL DEFAULT '',
      followed_categories TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_auth (
      user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      password_hash TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 1,
      reset_token TEXT,
      reset_expires_at TEXT
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'Sparkles',
      seo_title TEXT,
      seo_description TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      is_popular INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tools (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      logo_url TEXT,
      logo_source_url TEXT,
      logo_status TEXT NOT NULL DEFAULT 'missing',
      logo_format TEXT,
      logo_last_verified_at TEXT,
      logo_alt_text TEXT,
      logo_notes TEXT,
      description TEXT NOT NULL,
      short_description TEXT NOT NULL,
      website_url TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      secondary_categories TEXT NOT NULL DEFAULT '[]',
      pricing_model TEXT NOT NULL,
      pricing_details TEXT NOT NULL DEFAULT '',
      starting_price TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      launch_date TEXT,
      features TEXT NOT NULL DEFAULT '[]',
      use_cases TEXT NOT NULL DEFAULT '[]',
      pros TEXT NOT NULL DEFAULT '[]',
      limitations TEXT NOT NULL DEFAULT '[]',
      platforms TEXT NOT NULL DEFAULT '[]',
      tags TEXT NOT NULL DEFAULT '[]',
      keywords TEXT NOT NULL DEFAULT '[]',
      screenshots TEXT NOT NULL DEFAULT '[]',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      is_editors_choice INTEGER NOT NULL DEFAULT 0,
      is_trending INTEGER NOT NULL DEFAULT 0,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_free INTEGER NOT NULL DEFAULT 0,
      has_free_trial INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      has_api INTEGER NOT NULL DEFAULT 0,
      is_open_source INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      normalized_url TEXT,
      source_url TEXT,
      status TEXT NOT NULL DEFAULT 'published',
      last_verified_at TEXT,
      published_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tools_status ON tools(status, published_at);
    CREATE INDEX IF NOT EXISTS idx_tools_category ON tools(category_id);
    CREATE INDEX IF NOT EXISTS idx_tools_name ON tools(name);

    CREATE TABLE IF NOT EXISTS tool_tasks (
      tool_id TEXT NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      relevance_score INTEGER NOT NULL DEFAULT 80,
      PRIMARY KEY (tool_id, task_id)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      tool_id TEXT NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, tool_id)
    );

    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      is_public INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_items (
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      tool_id TEXT NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      added_at TEXT NOT NULL,
      PRIMARY KEY (collection_id, tool_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      tool_id TEXT NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL,
      UNIQUE (user_id, tool_id)
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      submitter_email TEXT NOT NULL,
      tool_name TEXT NOT NULL,
      website_url TEXT NOT NULL,
      logo_url TEXT,
      description TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      pricing_model TEXT NOT NULL DEFAULT 'Freemium',
      features TEXT NOT NULL DEFAULT '[]',
      platforms TEXT NOT NULL DEFAULT '[]',
      tags TEXT NOT NULL DEFAULT '[]',
      package_tier TEXT NOT NULL DEFAULT 'standard',
      status TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      tool_id TEXT NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tool_analytics (
      id TEXT PRIMARY KEY,
      tool_id TEXT REFERENCES tools(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT NOT NULL DEFAULT '/',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      upvotes INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'open',
      fulfilled_tool_id TEXT REFERENCES tools(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS guides (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      author_name TEXT NOT NULL,
      reading_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published',
      published_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS advertisements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      sponsor_name TEXT NOT NULL,
      target_url TEXT NOT NULL,
      placement TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS import_logs (
      id TEXT PRIMARY KEY,
      source_type TEXT NOT NULL,
      source_name TEXT NOT NULL,
      total_processed INTEGER NOT NULL DEFAULT 0,
      imported_count INTEGER NOT NULL DEFAULT 0,
      skipped_duplicates INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_updates (
      id TEXT PRIMARY KEY,
      update_date TEXT NOT NULL,
      window_type TEXT NOT NULL DEFAULT 'daily',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      tools_added INTEGER NOT NULL DEFAULT 0,
      verified_logos INTEGER NOT NULL DEFAULT 0,
      sources_checked TEXT NOT NULL DEFAULT '[]',
      added_tool_slugs TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_daily_updates_date ON daily_updates(update_date, created_at);
  `);

  // Idempotent migration for pre-existing local SQLite databases
  const colsRes = db.exec("PRAGMA table_info(tools)");
  const existingCols = new Set(
    (colsRes[0]?.values ?? []).map((row) => String(row[1]))
  );
  const newColumns: Array<[string, string]> = [
    ["secondary_categories", "TEXT NOT NULL DEFAULT '[]'"],
    ["starting_price", "TEXT NOT NULL DEFAULT ''"],
    ["company_name", "TEXT NOT NULL DEFAULT ''"],
    ["launch_date", "TEXT"],
    ["keywords", "TEXT NOT NULL DEFAULT '[]'"],
    ["is_free", "INTEGER NOT NULL DEFAULT 0"],
    ["has_free_trial", "INTEGER NOT NULL DEFAULT 0"],
    ["is_active", "INTEGER NOT NULL DEFAULT 1"],
    ["has_api", "INTEGER NOT NULL DEFAULT 0"],
    ["is_open_source", "INTEGER NOT NULL DEFAULT 0"],
    ["verification_status", "TEXT NOT NULL DEFAULT 'pending'"],
    ["normalized_url", "TEXT"],
    ["source_url", "TEXT"],
    ["logo_source_url", "TEXT"],
    ["logo_status", "TEXT NOT NULL DEFAULT 'missing'"],
    ["logo_format", "TEXT"],
    ["logo_last_verified_at", "TEXT"],
    ["logo_alt_text", "TEXT"],
    ["logo_notes", "TEXT"],
  ];
  for (const [col, def] of newColumns) {
    if (!existingCols.has(col)) {
      db.run(`ALTER TABLE tools ADD COLUMN ${col} ${def}`);
    }
  }
  db.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_tools_norm_url ON tools(normalized_url) WHERE normalized_url IS NOT NULL");
  db.run("CREATE INDEX IF NOT EXISTS idx_tools_verif ON tools(verification_status, is_active, status)");
  db.run("CREATE INDEX IF NOT EXISTS idx_tools_logo_status ON tools(logo_status)");
}

function seedDatabase(db: Database) {
  const now = new Date();
  const isoNow = now.toISOString();

  // Upsert all categories idempotently by slug
  const catStmt = db.prepare(
    "INSERT OR IGNORE INTO categories (id, name, slug, description, icon, seo_title, seo_description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  for (const cat of SEED_CATEGORIES) {
    catStmt.run([
      crypto.randomUUID(),
      cat.name,
      cat.slug,
      cat.description,
      cat.icon,
      cat.seo_title,
      cat.seo_description,
      isoNow,
    ]);
  }
  catStmt.free();

  // Build slug -> id map from database
  const catMap = new Map<string, string>();
  const catRows = db.exec("SELECT id, slug FROM categories");
  for (const r of catRows[0]?.values ?? []) {
    catMap.set(String(r[1]), String(r[0]));
  }

  // Upsert tasks idempotently by slug
  const taskStmt = db.prepare(
    "INSERT OR IGNORE INTO tasks (id, name, slug, description, category_id, is_popular, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  for (const task of SEED_TASKS) {
    taskStmt.run([
      crypto.randomUUID(),
      task.name,
      task.slug,
      task.description,
      catMap.get(task.category_slug) ?? null,
      task.is_popular ? 1 : 0,
      isoNow,
    ]);
  }
  taskStmt.free();

  const taskMap = new Map<string, string>();
  const taskRows = db.exec("SELECT id, slug FROM tasks");
  for (const r of taskRows[0]?.values ?? []) {
    taskMap.set(String(r[1]), String(r[0]));
  }

  // Upsert seed tools cleanly by slug
  const existingToolsRes = db.exec("SELECT id, slug FROM tools");
  const existingToolBySlug = new Map<string, string>();
  for (const r of existingToolsRes[0]?.values ?? []) {
    existingToolBySlug.set(String(r[1]), String(r[0]));
  }

  const toolInsert = db.prepare(`
    INSERT INTO tools (
      id, name, slug, logo_url, description, short_description, website_url,
      category_id, secondary_categories, pricing_model, pricing_details,
      starting_price, company_name, launch_date, features, use_cases, pros,
      limitations, platforms, tags, keywords, screenshots, is_featured, is_sponsored,
      is_editors_choice, is_trending, is_verified, is_free, has_free_trial,
      is_active, has_api, is_open_source, verification_status, normalized_url,
      source_url, status, last_verified_at, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const ttStmt = db.prepare(
    "INSERT OR IGNORE INTO tool_tasks (tool_id, task_id, relevance_score) VALUES (?, ?, ?)"
  );

  for (const tool of SEED_TOOLS) {
    const catId = catMap.get(tool.category_slug);
    if (!catId) continue;

    let toolId = existingToolBySlug.get(tool.slug);
    const normUrl = tool.website_url.trim().replace(/\/+$/, "").toLowerCase();
    const isFree =
      tool.pricing_model === "Free" || tool.pricing_model === "Open Source" ? 1 : 0;
    const hasTrial = tool.pricing_model === "Free Trial" ? 1 : 0;
    const verifStatus = tool.is_verified ? "verified" : "pending";

    if (!toolId) {
      toolId = crypto.randomUUID();
      const pubDate = new Date(
        now.getTime() - tool.published_days_ago * 24 * 60 * 60 * 1000
      ).toISOString();

      toolInsert.run([
        toolId,
        tool.name,
        tool.slug,
        null,
        tool.description,
        tool.short_description,
        tool.website_url,
        catId,
        JSON.stringify(tool.secondary_categories ?? []),
        tool.pricing_model,
        tool.pricing_details,
        tool.starting_price ?? "",
        tool.company_name ?? "",
        tool.launch_date ?? null,
        JSON.stringify(tool.features),
        JSON.stringify(tool.use_cases),
        JSON.stringify(tool.pros),
        JSON.stringify(tool.limitations),
        JSON.stringify(tool.platforms),
        JSON.stringify(tool.tags),
        JSON.stringify(tool.keywords ?? []),
        JSON.stringify([]),
        tool.is_featured ? 1 : 0,
        tool.is_sponsored ? 1 : 0,
        tool.is_editors_choice ? 1 : 0,
        tool.is_trending ? 1 : 0,
        tool.is_verified ? 1 : 0,
        isFree,
        hasTrial,
        tool.has_api ? 1 : 0,
        tool.is_open_source ? 1 : 0,
        verifStatus,
        normUrl,
        tool.website_url,
        "published",
        isoNow,
        pubDate,
        pubDate,
        isoNow,
      ]);
    } else {
      db.run(
        "UPDATE tools SET category_id = ?, company_name = ?, starting_price = ?, is_free = ?, has_free_trial = ?, has_api = ?, is_open_source = ?, verification_status = ?, normalized_url = ?, keywords = ?, platforms = ? WHERE id = ?",
        [
          catId,
          tool.company_name ?? "",
          tool.starting_price ?? "",
          isFree,
          hasTrial,
          tool.has_api ? 1 : 0,
          tool.is_open_source ? 1 : 0,
          verifStatus,
          normUrl,
          JSON.stringify(tool.keywords ?? []),
          JSON.stringify(tool.platforms),
          toolId,
        ]
      );
    }

    for (const mapping of tool.task_slugs) {
      const taskId = taskMap.get(mapping.slug);
      if (taskId) {
        ttStmt.run([toolId, taskId, mapping.score]);
      }
    }
  }
  toolInsert.free();
  ttStmt.free();

  // Seed guides
  const guideStmt = db.prepare(
    "INSERT OR IGNORE INTO guides (id, title, slug, excerpt, content, category, author_name, reading_time, status, published_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  for (const g of SEED_GUIDES) {
    const pubDate = new Date(
      now.getTime() - g.published_days_ago * 24 * 60 * 60 * 1000
    ).toISOString();
    guideStmt.run([
      crypto.randomUUID(),
      g.title,
      g.slug,
      g.excerpt,
      g.content,
      g.category,
      g.author_name,
      g.reading_time,
      "published",
      pubDate,
      pubDate,
    ]);
  }
  guideStmt.free();

  // Seed default local admin account if absent
  const adminEmail =
    process.env.LOCAL_ADMIN_EMAIL || "admin@aiforall.local";
  const adminPassword =
    process.env.LOCAL_ADMIN_PASSWORD || "AiForAllAdmin!2026";
  const existingAdmin = db.exec(
    `SELECT id FROM profiles WHERE email = '${adminEmail.replace(/'/g, "''")}'`
  );
  if ((existingAdmin[0]?.values?.length ?? 0) === 0) {
    const adminId = crypto.randomUUID();
    db.run(
      "INSERT INTO profiles (id, name, email, avatar_url, role, is_suspended, bio, followed_categories, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)",
      [
        adminId,
        "AiFORALL Admin",
        adminEmail,
        null,
        "admin",
        "Platform administrator",
        "[]",
        isoNow,
      ]
    );
    db.run(
      "INSERT INTO local_auth (user_id, password_hash, email_verified) VALUES (?, ?, 1)",
      [adminId, hashPassword(adminPassword)]
    );
  }

  db.run(
    "INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)",
    [
      "general",
      JSON.stringify({
        siteName: "AiFORALL",
        tagline: "Discover AI. Unlock Possibilities.",
        submissionsEnabled: true,
        semanticSearchEnabled: true,
        seoDescription:
          "Discover the Best AI Tools for Everything on AiFORALL.",
      }),
      isoNow,
    ]
  );
}

export async function getLocalDb(): Promise<Database> {
  if (globalState.__aiforallDb?.dbInstance) {
    return globalState.__aiforallDb.dbInstance;
  }
  if (!globalState.__aiforallDb?.dbPromise) {
    globalState.__aiforallDb!.dbPromise = (async () => {
      const wasmPath = path.join(
        process.cwd(),
        "node_modules",
        "sql.js",
        "dist",
        "sql-wasm.wasm"
      );
      const wasmBinary = fs.readFileSync(/*turbopackIgnore: true*/ wasmPath);
      const SQL = await initSqlJs({
        wasmBinary: wasmBinary.buffer.slice(
          wasmBinary.byteOffset,
          wasmBinary.byteOffset + wasmBinary.byteLength
        ),
      });

      if (!fs.existsSync(/*turbopackIgnore: true*/ DB_DIR)) {
        fs.mkdirSync(/*turbopackIgnore: true*/ DB_DIR, { recursive: true });
      }

      let db: Database;
      if (fs.existsSync(/*turbopackIgnore: true*/ DB_FILE)) {
        const fileBuffer = fs.readFileSync(/*turbopackIgnore: true*/ DB_FILE);
        db = new SQL.Database(new Uint8Array(fileBuffer));
      } else if (fs.existsSync(/*turbopackIgnore: true*/ BUNDLED_DB_FILE)) {
        const fileBuffer = fs.readFileSync(/*turbopackIgnore: true*/ BUNDLED_DB_FILE);
        db = new SQL.Database(new Uint8Array(fileBuffer));
      } else {
        db = new SQL.Database();
      }

      createSchema(db);
      seedDatabase(db);
      persistLocalDb(db);
      globalState.__aiforallDb!.dbInstance = db;
      return db;
    })();
  }
  return globalState.__aiforallDb!.dbPromise;
}

export function persistLocalDb(db: Database): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const data = db.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

export async function queryAll<T = Record<string, SqlValue>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T[]> {
  const db = await getLocalDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export async function queryOne<T = Record<string, SqlValue>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function executeSql(
  sql: string,
  params: SqlValue[] = []
): Promise<void> {
  const db = await getLocalDb();
  db.run(sql, params);
  persistLocalDb(db);
}
