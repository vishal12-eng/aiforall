# AiFORALL Production Deployment Guide

## 1. Prerequisites

- A [Supabase](https://supabase.com) project (PostgreSQL + Auth + Storage)
- A [Vercel](https://vercel.com) account for Next.js hosting
- Optional: An OpenAI (`OPENAI_API_KEY`) or Google Gemini (`GEMINI_API_KEY`) key for server-side semantic task ranking
- Optional: A custom domain configured in Vercel DNS (SSL is provisioned automatically by Vercel)

## 2. Database Setup (Supabase PostgreSQL)

Run the SQL files in `supabase/` in exact order via the Supabase SQL Editor or Supabase CLI (`supabase db push`):

1. `supabase/migrations/0001_schema.sql` — Creates all relational tables (`profiles`, `categories`, `tasks`, `tools`, `tool_tasks`, `favorites`, `collections`, `collection_items`, `reviews`, `submissions`, `reports`, `newsletter`, `tool_analytics`, `notifications`, `ai_requests`, `guides`, `advertisements`, `site_settings`, `admin_audit_logs`, `contact_messages`).
2. `supabase/migrations/0002_rls.sql` — Enables Row Level Security on every table and creates least-privilege policies + `public.is_admin()`.
3. `supabase/migrations/0003_functions_and_indexes.sql` — Creates trigram/search indexes, `updated_at` triggers, `handle_new_user()` Auth trigger, and the `aiforall-media` Storage bucket.
4. `supabase/seed.sql` — Populates the initial 32 AI categories, 16 tasks, 34 verified AI tools, `tool_tasks` mappings, and 4 guides.

## 3. Supabase Authentication & Admin Role

1. In Supabase Dashboard → **Authentication → Providers**, enable **Email** and optionally **Google** (add your Google OAuth Client ID/Secret).
2. Add your production callback URL under **Authentication → URL Configuration → Redirect URLs**:
   - `https://your-domain.com/auth/callback`
   - `http://localhost:3000/auth/callback`
3. Sign up with your administrator email, then promote your profile to admin in the Supabase SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@domain.com';
   ```

## 4. Environment Variables (Vercel)

Configure the following environment variables in Vercel Project Settings:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical HTTPS domain (e.g. `https://aiforall.ai`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only Supabase service role key (never expose to browser) |
| `AUTH_SECRET` | Yes | Random 32+ char secret for signing tokens |
| `OPENAI_API_KEY` or `GEMINI_API_KEY` | Optional | Enables AI semantic ranking in `/tasks` |
| `STRIPE_SECRET_KEY` & `STRIPE_WEBHOOK_SECRET` | Optional | Enables paid checkout & verified webhooks when configured |

## 5. Deploy to Vercel

1. Push the `aiforall` directory to GitHub/GitLab/Bitbucket.
2. Import the repository in Vercel (`Framework Preset: Next.js`).
3. Set the environment variables above and click **Deploy**.
4. Connect your custom domain under **Settings → Domains**; Vercel provisions TLS/SSL automatically.
5. Verify `/api/health` returns `{"status":"ok","database":"supabase"}`.
