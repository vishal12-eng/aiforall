-- AiFORALL Row Level Security (RLS) Policies Migration 0002

-- Helper function: checks if current authenticated user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_suspended = FALSE
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertisements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Public profiles readable for display names" ON public.profiles
  FOR SELECT USING (TRUE);
CREATE POLICY "Users update own profile without escalating role" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "Admins manage all profiles" ON public.profiles
  FOR ALL USING (public.is_admin());

-- Categories & Tasks & Guides & Advertisements (public read, admin write)
CREATE POLICY "Categories public read" ON public.categories FOR SELECT USING (TRUE);
CREATE POLICY "Categories admin write" ON public.categories FOR ALL USING (public.is_admin());

CREATE POLICY "Tasks public read" ON public.tasks FOR SELECT USING (TRUE);
CREATE POLICY "Tasks admin write" ON public.tasks FOR ALL USING (public.is_admin());

CREATE POLICY "Guides public read published" ON public.guides
  FOR SELECT USING (status = 'published' OR public.is_admin());
CREATE POLICY "Guides admin write" ON public.guides FOR ALL USING (public.is_admin());

CREATE POLICY "Ads public read active" ON public.advertisements
  FOR SELECT USING (status = 'active' OR public.is_admin());
CREATE POLICY "Ads admin write" ON public.advertisements FOR ALL USING (public.is_admin());

-- Tools & Tool Tasks
CREATE POLICY "Tools public read published" ON public.tools
  FOR SELECT USING (status = 'published' OR public.is_admin());
CREATE POLICY "Tools admin write" ON public.tools FOR ALL USING (public.is_admin());

CREATE POLICY "Tool tasks public read" ON public.tool_tasks FOR SELECT USING (TRUE);
CREATE POLICY "Tool tasks admin write" ON public.tool_tasks FOR ALL USING (public.is_admin());

-- Favorites
CREATE POLICY "Users read own favorites" ON public.favorites
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own favorites" ON public.favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own favorites" ON public.favorites
  FOR DELETE USING (auth.uid() = user_id);

-- Collections & Collection Items
CREATE POLICY "Users read own or public collections" ON public.collections
  FOR SELECT USING (auth.uid() = user_id OR is_public = TRUE OR public.is_admin());
CREATE POLICY "Users manage own collections" ON public.collections
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users read accessible collection items" ON public.collection_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_id AND (c.user_id = auth.uid() OR c.is_public = TRUE)
    )
  );
CREATE POLICY "Users manage own collection items" ON public.collection_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_id AND c.user_id = auth.uid()
    )
  );

-- Reviews
CREATE POLICY "Published reviews public read" ON public.reviews
  FOR SELECT USING (status = 'published' OR auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Authenticated users insert own review" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update/delete own review" ON public.reviews
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own review" ON public.reviews
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admins moderate reviews" ON public.reviews
  FOR ALL USING (public.is_admin());

-- Submissions
CREATE POLICY "Users read own submissions" ON public.submissions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Anyone can submit a tool" ON public.submissions
  FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Admins manage submissions" ON public.submissions
  FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admins delete submissions" ON public.submissions
  FOR DELETE USING (public.is_admin());

-- Reports
CREATE POLICY "Users create reports" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Admins manage reports" ON public.reports
  FOR ALL USING (public.is_admin());

-- Newsletter
CREATE POLICY "Anyone can subscribe newsletter" ON public.newsletter
  FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admins read newsletter" ON public.newsletter
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins manage newsletter" ON public.newsletter
  FOR UPDATE USING (public.is_admin());

-- Tool Analytics (insert allowed for tracking via API, read admin only)
CREATE POLICY "Analytics insert" ON public.tool_analytics
  FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Analytics admin read" ON public.tool_analytics
  FOR SELECT USING (public.is_admin());

-- Notifications
CREATE POLICY "Users read own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users mark own notifications read" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins create notifications" ON public.notifications
  FOR INSERT WITH CHECK (public.is_admin());

-- AI Requests
CREATE POLICY "AI requests public read" ON public.ai_requests FOR SELECT USING (TRUE);
CREATE POLICY "Authenticated users create AI requests" ON public.ai_requests
  FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Admins manage AI requests" ON public.ai_requests
  FOR ALL USING (public.is_admin());

-- Site settings & audit logs & contact
CREATE POLICY "Site settings public read" ON public.site_settings FOR SELECT USING (TRUE);
CREATE POLICY "Site settings admin write" ON public.site_settings FOR ALL USING (public.is_admin());
CREATE POLICY "Audit logs admin only" ON public.admin_audit_logs FOR ALL USING (public.is_admin());
CREATE POLICY "Contact anyone insert" ON public.contact_messages FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Contact admin read" ON public.contact_messages FOR ALL USING (public.is_admin());
