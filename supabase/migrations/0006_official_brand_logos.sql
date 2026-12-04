-- Official Brand Logo verification & asset metadata
ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS logo_source_url TEXT,
  ADD COLUMN IF NOT EXISTS logo_status TEXT NOT NULL DEFAULT 'missing' CHECK (logo_status IN ('verified', 'unverified', 'missing', 'broken')),
  ADD COLUMN IF NOT EXISTS logo_format TEXT,
  ADD COLUMN IF NOT EXISTS logo_last_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS logo_alt_text TEXT,
  ADD COLUMN IF NOT EXISTS logo_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_tools_logo_status ON public.tools(logo_status);
