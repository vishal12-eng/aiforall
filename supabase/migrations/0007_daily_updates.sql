-- Automated daily & weekly AI tools sync audit & digest log
CREATE TABLE IF NOT EXISTS public.daily_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  update_date DATE NOT NULL,
  window_type TEXT NOT NULL DEFAULT 'daily' CHECK (window_type IN ('daily', 'weekly', 'manual')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  tools_added INTEGER NOT NULL DEFAULT 0,
  verified_logos INTEGER NOT NULL DEFAULT 0,
  sources_checked JSONB NOT NULL DEFAULT '[]'::jsonb,
  added_tool_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_updates_date ON public.daily_updates(update_date DESC, created_at DESC);

ALTER TABLE public.daily_updates ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'daily_updates' AND policyname = 'Public read daily updates'
  ) THEN
    CREATE POLICY "Public read daily updates"
      ON public.daily_updates
      FOR SELECT
      USING (true);
  END IF;
END $$;
