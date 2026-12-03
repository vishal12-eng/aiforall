-- AiFORALL Migration 0004: Scalable Worldwide Directory Expansion

ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS secondary_categories TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS starting_price TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS company_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS launch_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS keywords TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS has_api BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_open_source BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS source_url TEXT;

CREATE INDEX IF NOT EXISTS idx_tools_active_status ON public.tools (is_active, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_tools_name_lower ON public.tools (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_tools_open_source ON public.tools (is_open_source) WHERE is_open_source = TRUE;
CREATE INDEX IF NOT EXISTS idx_tools_has_api ON public.tools (has_api) WHERE has_api = TRUE;
CREATE INDEX IF NOT EXISTS idx_tools_keywords ON public.tools USING gin (keywords);
CREATE INDEX IF NOT EXISTS idx_tools_platforms ON public.tools USING gin (platforms);

CREATE TABLE IF NOT EXISTS public.import_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type TEXT NOT NULL,
  source_name TEXT NOT NULL,
  total_processed INTEGER NOT NULL DEFAULT 0,
  imported_count INTEGER NOT NULL DEFAULT 0,
  skipped_duplicates INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.import_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Import logs admin only" ON public.import_logs
  FOR ALL USING (public.is_admin());
