-- Phase 6: Private area — security settings, private items, encrypted storage

CREATE TABLE IF NOT EXISTS security_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  vault_enabled boolean NOT NULL DEFAULT false,
  unlock_method text NOT NULL DEFAULT 'pin' CHECK (unlock_method IN ('pin', 'pattern', 'biometric')),
  private_trigger_type text NOT NULL DEFAULT 'long_press' CHECK (private_trigger_type IN ('long_press', 'hotspot', 'gesture')),
  private_trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  auto_lock_seconds integer NOT NULL DEFAULT 120,
  biometric_enabled boolean NOT NULL DEFAULT false,
  pin_hash text,
  pattern_hash text,
  failed_attempts integer NOT NULL DEFAULT 0,
  lockout_until timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('note', 'journal', 'document', 'media', 'goal', 'personal_info')),
  title text NOT NULL DEFAULT '',
  encrypted_content text,
  encrypted_metadata text,
  storage_path text,
  mime_type text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_private_items_user ON private_items(user_id, type, updated_at DESC);

ALTER TABLE security_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY security_settings_all ON security_settings
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY private_items_all ON private_items
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Private files bucket (not public — signed URLs only)
INSERT INTO storage.buckets (id, name, public)
VALUES ('private-files', 'private-files', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  CREATE POLICY private_files_select ON storage.objects FOR SELECT
    USING (bucket_id = 'private-files' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY private_files_insert ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'private-files' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY private_files_update ON storage.objects FOR UPDATE
    USING (bucket_id = 'private-files' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY private_files_delete ON storage.objects FOR DELETE
    USING (bucket_id = 'private-files' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Auto-create security_settings row for new users
CREATE OR REPLACE FUNCTION public.handle_new_user_security()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO security_settings (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_security ON auth.users;
CREATE TRIGGER on_auth_user_created_security
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_security();

-- Backfill existing users
INSERT INTO security_settings (user_id)
SELECT id FROM auth.users
ON CONFLICT (user_id) DO NOTHING;
