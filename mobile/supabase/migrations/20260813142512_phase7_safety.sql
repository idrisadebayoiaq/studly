-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813142512  Name: phase7_safety

ALTER TABLE security_settings ADD COLUMN IF NOT EXISTS app_lock_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'moderator' CHECK (role IN ('super_admin', 'admin', 'moderator')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS moderation_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  content_type text NOT NULL CHECK (content_type IN ('post', 'message', 'comment', 'profile')),
  content_id uuid,
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution_notes text,
  created_at timestamptz DEFAULT now(),
  resolved_at timestamptz
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  target_type text,
  target_id uuid,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_moderation_queue_status ON moderation_queue(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin ON audit_logs(admin_id, created_at DESC);

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE moderation_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_users_select ON admin_users FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY moderation_queue_admin ON moderation_queue FOR ALL
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM admin_users WHERE user_id = auth.uid()));

CREATE POLICY audit_logs_admin ON audit_logs FOR ALL
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = auth.uid()))
  WITH CHECK (auth.uid() = admin_id);

CREATE OR REPLACE FUNCTION public.queue_report_for_moderation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO moderation_queue (report_id, content_type, content_id, reporter_id, reason)
  VALUES (
    NEW.id,
    CASE
      WHEN NEW.reported_message_id IS NOT NULL THEN 'message'
      WHEN NEW.reported_post_id IS NOT NULL THEN 'post'
      WHEN NEW.reported_user_id IS NOT NULL THEN 'profile'
      ELSE 'post'
    END,
    COALESCE(NEW.reported_post_id, NEW.reported_message_id, NEW.reported_user_id),
    NEW.reporter_id,
    NEW.reason
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_queue_report ON reports;
CREATE TRIGGER trg_queue_report AFTER INSERT ON reports FOR EACH ROW EXECUTE FUNCTION public.queue_report_for_moderation();
