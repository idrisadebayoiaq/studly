-- Announcements, appeals, expanded admin moderation

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS ban_reason text,
  ADD COLUMN IF NOT EXISTS banned_until timestamptz;

ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS reported_comment_id uuid REFERENCES post_comments(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS admin_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL CHECK (category IN ('feature_feedback', 'app_problems', 'other')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'closed')),
  allow_replies boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS announcement_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES admin_announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS account_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_announcements_status ON admin_announcements(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcement_replies_announcement ON announcement_replies(announcement_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_account_appeals_status ON account_appeals(status, created_at DESC);

ALTER TABLE admin_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_appeals ENABLE ROW LEVEL SECURITY;

-- Announcements: users read active; admins manage all
CREATE POLICY admin_announcements_read ON admin_announcements FOR SELECT
  USING (status = 'active' OR public.is_studly_admin());

CREATE POLICY admin_announcements_write ON admin_announcements FOR ALL
  USING (public.is_studly_super_admin())
  WITH CHECK (public.is_studly_super_admin());

-- Replies: users on active announcements; admins read all
CREATE POLICY announcement_replies_read ON announcement_replies FOR SELECT
  USING (
    public.is_studly_admin()
    OR EXISTS (
      SELECT 1 FROM admin_announcements a
      WHERE a.id = announcement_id AND a.status = 'active' AND a.allow_replies
    )
  );

CREATE POLICY announcement_replies_insert ON announcement_replies FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM admin_announcements a
      WHERE a.id = announcement_id AND a.status = 'active' AND a.allow_replies
    )
  );

CREATE POLICY announcement_replies_admin_delete ON announcement_replies FOR DELETE
  USING (public.is_studly_super_admin());

-- Appeals
CREATE POLICY account_appeals_user_read ON account_appeals FOR SELECT
  USING (auth.uid() = user_id OR public.is_studly_admin());

CREATE POLICY account_appeals_user_insert ON account_appeals FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.account_status IN ('suspended', 'restricted')
    )
  );

CREATE POLICY account_appeals_admin_update ON account_appeals FOR UPDATE
  USING (public.is_studly_super_admin())
  WITH CHECK (public.is_studly_super_admin());

-- Admin content removal policies
CREATE POLICY posts_admin_delete ON posts FOR DELETE USING (public.is_studly_super_admin());
CREATE POLICY post_comments_admin_delete ON post_comments FOR DELETE USING (public.is_studly_super_admin());
CREATE POLICY post_media_admin_delete ON post_media FOR DELETE USING (public.is_studly_super_admin());
CREATE POLICY messages_admin_delete ON messages FOR DELETE USING (public.is_studly_super_admin());
CREATE POLICY message_media_admin_delete ON message_media FOR DELETE USING (public.is_studly_super_admin());
CREATE POLICY communities_admin_delete ON communities FOR DELETE USING (public.is_studly_super_admin());
CREATE POLICY conversations_admin_delete ON conversations FOR DELETE USING (public.is_studly_super_admin());

-- Admin broadcast notifications
CREATE OR REPLACE FUNCTION public.notify_all_users(
  p_type text,
  p_title text,
  p_body text,
  p_data jsonb DEFAULT '{}'::jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted_count integer;
BEGIN
  IF NOT public.is_studly_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO notifications (user_id, type, title, body, data)
  SELECT id, p_type, p_title, p_body, p_data
  FROM profiles
  WHERE account_status = 'active';

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;

-- Auto-restore expired temporary bans
CREATE OR REPLACE FUNCTION public.restore_expired_bans()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.account_status = 'suspended'
     AND NEW.banned_until IS NOT NULL
     AND NEW.banned_until <= now() THEN
    NEW.account_status := 'active';
    NEW.ban_reason := NULL;
    NEW.banned_until := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restore_expired_bans ON profiles;
CREATE TRIGGER trg_restore_expired_bans
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.restore_expired_bans();

DROP POLICY IF EXISTS notifications_admin_insert ON notifications;
CREATE POLICY notifications_admin_insert ON notifications FOR INSERT
  WITH CHECK (public.is_studly_admin());
