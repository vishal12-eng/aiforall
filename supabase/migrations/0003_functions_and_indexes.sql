-- AiFORALL Indexes, Triggers, Views & Storage Migration 0003

-- Indexes for fast search, filtering, and joins
CREATE INDEX IF NOT EXISTS idx_tools_status_published ON public.tools (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_tools_category ON public.tools (category_id);
CREATE INDEX IF NOT EXISTS idx_tools_pricing ON public.tools (pricing_model);
CREATE INDEX IF NOT EXISTS idx_tools_featured ON public.tools (is_featured) WHERE is_featured = TRUE;
CREATE INDEX IF NOT EXISTS idx_tools_trending ON public.tools (is_trending) WHERE is_trending = TRUE;
CREATE INDEX IF NOT EXISTS idx_tools_name_trgm ON public.tools USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tools_short_desc_trgm ON public.tools USING gin (short_description gin_trgm_ops);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tools_website_url_unique ON public.tools (LOWER(website_url));

CREATE INDEX IF NOT EXISTS idx_tasks_category ON public.tasks (category_id);
CREATE INDEX IF NOT EXISTS idx_tool_tasks_task ON public.tool_tasks (task_id, relevance_score DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_tool ON public.favorites (tool_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON public.favorites (user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_tool ON public.reviews (tool_id, status);
CREATE INDEX IF NOT EXISTS idx_analytics_tool_event ON public.tool_analytics (tool_id, event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON public.submissions (status, created_at DESC);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tools_updated_at ON public.tools;
CREATE TRIGGER trg_tools_updated_at
  BEFORE UPDATE ON public.tools
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url',
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Supabase Storage bucket for tool logos, screenshots, and avatars
INSERT INTO storage.buckets (id, name, public)
VALUES ('aiforall-media', 'aiforall-media', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public media read" ON storage.objects
  FOR SELECT USING (bucket_id = 'aiforall-media');

CREATE POLICY "Authenticated media upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'aiforall-media' AND auth.role() = 'authenticated');
