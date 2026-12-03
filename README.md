# AiFORALL — One AI Directory. Infinite Possibilities.

**AiFORALL** is an end-to-end AI tools discovery platform built with Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Zod, and Supabase PostgreSQL (with an automatic local SQLite persistence fallback when Supabase credentials are not yet configured).

## Features Implemented

- **Intelligent Discovery & Search**: Real-time autocomplete across tools, categories, and tasks (`/api/search`), recent & popular searches, and global Free Mode toggle.
- **Task-Based Discovery (`/tasks`, `/tasks/[slug]`)**: Natural-language problem solver mapping user goals to verified database tools, with optional server-side OpenAI/Gemini semantic ranking (`OPENAI_API_KEY` or `GEMINI_API_KEY`) and deterministic keyword/synonym fallback.
- **32 AI Categories & Discovery Views**: `/discover`, `/trending`, `/just-launched`, `/most-saved`, `/free-tools`, `/categories`, `/categories/[slug]` with multi-category, pricing, and platform filters, sorting, URL query syncing, grid/list views, and pagination.
- **Tool Detail & Comparison (`/tools/[slug]`, `/compare`)**: Verified badges, pricing details, platforms, features, pros/limitations, real community reviews & ratings, alternatives, related tools, bookmarking, collections, reporting, outbound click tracking, and side-by-side comparison.
- **User Authentication & Profile (`/login`, `/signup`, `/forgot-password`, `/profile`)**: Supabase Auth (Email + Google OAuth) or local scrypt + HMAC-signed HTTP-only session auth, Saved Tools, Custom Collections, Submission tracking, Reviews, and Account Settings.
- **Tool Submission & Moderation (`/submit-ai`, `/admin`)**: Duplicate URL detection, pending queue, admin notifications, and protected Admin Dashboard (`/admin`) with Tools CRUD, Categories CRUD, Submissions Approve/Reject, User Roles & Suspension, Reviews & Reports Moderation, Sponsored Banners & Newsletter list, Analytics, Settings, and Audit Logs.
- **Technical SEO & Security**: Dynamic metadata, JSON-LD (`WebSite` + `SoftwareApplication`), `/sitemap.xml`, `/robots.txt`, Zod validation, XSS text sanitization, sliding-window rate limiting, HTTP security headers, and Supabase Row Level Security (`0002_rls.sql`).

## Quick Start (Local Development)

```bash
npm install
cp .env.example .env.local
npm run dev
```

When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are left unset, AiFORALL automatically initializes a persistent local SQLite database at `data/aiforall.db` with all 32 categories, 16 tasks, 34 real AI tools, and 4 editorial guides.

Default local-mode admin login (configurable via `.env.local`):
- **Email**: `admin@aiforall.local`
- **Password**: `AiForAllAdmin!2026`

## Production Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Supabase PostgreSQL migrations, RLS setup, OAuth configuration, and Vercel deployment steps.
