import fs from "node:fs";
import path from "node:path";
import {
  SEED_CATEGORIES,
  SEED_GUIDES,
  SEED_TASKS,
  SEED_TOOLS,
} from "../src/lib/seed-data";

const esc = (s: unknown) => "'" + String(s ?? "").replace(/'/g, "''") + "'";
const arr = (a: string[] | undefined) =>
  "ARRAY[" + (a || []).map(esc).join(",") + "]::text[]";

const lines: string[] = [
  "-- AiFORALL Production Seed Data",
  "-- Run after migrations 0001, 0002, 0003, and 0004",
  "",
];

for (const c of SEED_CATEGORIES) {
  lines.push(
    `INSERT INTO public.categories (name, slug, description, icon, seo_title, seo_description) VALUES (${esc(c.name)}, ${esc(c.slug)}, ${esc(c.description)}, ${esc(c.icon)}, ${esc(c.seo_title)}, ${esc(c.seo_description)}) ON CONFLICT (slug) DO NOTHING;`
  );
}
lines.push("");

for (const tk of SEED_TASKS) {
  lines.push(
    `INSERT INTO public.tasks (name, slug, description, category_id, is_popular) VALUES (${esc(tk.name)}, ${esc(tk.slug)}, ${esc(tk.description)}, (SELECT id FROM public.categories WHERE slug = ${esc(tk.category_slug)}), ${tk.is_popular}) ON CONFLICT (slug) DO NOTHING;`
  );
}
lines.push("");

for (const tl of SEED_TOOLS) {
  lines.push(
    `INSERT INTO public.tools (name, slug, short_description, description, website_url, category_id, secondary_categories, pricing_model, pricing_details, starting_price, company_name, launch_date, features, use_cases, pros, limitations, platforms, tags, keywords, is_featured, is_sponsored, is_editors_choice, is_trending, is_verified, is_active, has_api, is_open_source, source_url, status, last_verified_at, published_at) VALUES (${esc(tl.name)}, ${esc(tl.slug)}, ${esc(tl.short_description)}, ${esc(tl.description)}, ${esc(tl.website_url)}, (SELECT id FROM public.categories WHERE slug = ${esc(tl.category_slug)}), ${arr(tl.secondary_categories)}, ${esc(tl.pricing_model)}, ${esc(tl.pricing_details)}, ${esc(tl.starting_price ?? "")}, ${esc(tl.company_name ?? "")}, ${tl.launch_date ? esc(tl.launch_date) : "NULL"}, ${arr(tl.features)}, ${arr(tl.use_cases)}, ${arr(tl.pros)}, ${arr(tl.limitations)}, ${arr(tl.platforms)}, ${arr(tl.tags)}, ${arr(tl.keywords)}, ${tl.is_featured}, ${tl.is_sponsored}, ${tl.is_editors_choice}, ${tl.is_trending}, ${tl.is_verified}, TRUE, ${Boolean(tl.has_api)}, ${Boolean(tl.is_open_source)}, ${esc(tl.website_url)}, 'published', NOW(), NOW() - INTERVAL '${tl.published_days_ago} days') ON CONFLICT (slug) DO NOTHING;`
  );
  for (const m of tl.task_slugs) {
    lines.push(
      `INSERT INTO public.tool_tasks (tool_id, task_id, relevance_score) SELECT t.id, tk.id, ${m.score} FROM public.tools t, public.tasks tk WHERE t.slug = ${esc(tl.slug)} AND tk.slug = ${esc(m.slug)} ON CONFLICT DO NOTHING;`
    );
  }
}
lines.push("");

for (const g of SEED_GUIDES) {
  lines.push(
    `INSERT INTO public.guides (title, slug, excerpt, content, category, author_name, reading_time, status, published_at) VALUES (${esc(g.title)}, ${esc(g.slug)}, ${esc(g.excerpt)}, ${esc(g.content)}, ${esc(g.category)}, ${esc(g.author_name)}, ${esc(g.reading_time)}, 'published', NOW() - INTERVAL '${g.published_days_ago} days') ON CONFLICT (slug) DO NOTHING;`
  );
}

fs.writeFileSync(
  path.join(process.cwd(), "supabase", "seed.sql"),
  lines.join("\n") + "\n"
);
console.log(`Generated supabase/seed.sql (${lines.length} lines)`);
