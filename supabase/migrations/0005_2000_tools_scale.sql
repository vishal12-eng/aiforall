-- AiFORALL Migration 0005: 2000+ Tools Scale, Verification Status & Unknown Pricing

ALTER TABLE public.tools DROP CONSTRAINT IF EXISTS tools_pricing_model_check;
ALTER TABLE public.tools
  ADD CONSTRAINT tools_pricing_model_check
  CHECK (pricing_model IN ('Free', 'Freemium', 'Paid', 'Free Trial', 'Open Source', 'Unknown'));

ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS is_free BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_free_trial BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  ADD COLUMN IF NOT EXISTS normalized_url TEXT;

UPDATE public.tools
SET
  is_free = (pricing_model IN ('Free', 'Open Source')),
  has_free_trial = (pricing_model = 'Free Trial'),
  verification_status = CASE WHEN is_verified THEN 'verified' ELSE 'pending' END,
  normalized_url = LOWER(REGEXP_REPLACE(website_url, '/+$', ''))
WHERE normalized_url IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tools_normalized_url_unique
  ON public.tools (normalized_url) WHERE normalized_url IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tools_verification_status
  ON public.tools (verification_status, is_active, status);
