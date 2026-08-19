-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813145707  Name: font_scale_admin_permissions

ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS font_scale text NOT NULL DEFAULT 'moderate';
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '{}'::jsonb;
DROP POLICY IF EXISTS admin_users_super_manage ON admin_users;
CREATE POLICY admin_users_super_manage ON admin_users FOR INSERT WITH CHECK (public.is_studly_super_admin() AND role <> 'super_admin');
DROP POLICY IF EXISTS admin_users_super_update ON admin_users;
CREATE POLICY admin_users_super_update ON admin_users FOR UPDATE USING (public.is_studly_super_admin()) WITH CHECK (public.is_studly_super_admin() AND role <> 'super_admin');
DROP POLICY IF EXISTS admin_users_super_delete ON admin_users;
CREATE POLICY admin_users_super_delete ON admin_users FOR DELETE USING (public.is_studly_super_admin() AND role <> 'super_admin');
CREATE OR REPLACE FUNCTION public.lookup_user_id_by_email(p_email text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN IF NOT public.is_studly_super_admin() THEN RAISE EXCEPTION 'Not authorized'; END IF; RETURN (SELECT id FROM auth.users WHERE lower(email) = lower(trim(p_email)) LIMIT 1); END; $$;
CREATE OR REPLACE FUNCTION public.add_studly_admin(p_email text, p_role text DEFAULT 'moderator', p_permissions jsonb DEFAULT '{}'::jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE v_user_id uuid; v_admin_id uuid; BEGIN IF NOT public.is_studly_super_admin() THEN RAISE EXCEPTION 'Not authorized'; END IF; IF p_role = 'super_admin' THEN RAISE EXCEPTION 'Cannot assign super_admin via this function'; END IF; v_user_id := (SELECT id FROM auth.users WHERE lower(email) = lower(trim(p_email)) LIMIT 1); IF v_user_id IS NULL THEN RAISE EXCEPTION 'No user found with that email'; END IF; INSERT INTO admin_users (user_id, role, permissions) VALUES (v_user_id, p_role, COALESCE(p_permissions, '{}'::jsonb)) ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, permissions = EXCLUDED.permissions RETURNING id INTO v_admin_id; RETURN v_admin_id; END; $$;
