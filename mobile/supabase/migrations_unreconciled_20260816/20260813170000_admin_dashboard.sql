-- Phase 7/8: Admin dashboard policies, account status, super admin seed

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'active'
  CHECK (account_status IN ('active', 'suspended', 'restricted'));

CREATE OR REPLACE FUNCTION public.is_studly_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM admin_users WHERE user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.is_studly_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin_users
    WHERE user_id = auth.uid() AND role IN ('super_admin', 'admin')
  );
$$;

-- Admin policies
DROP POLICY IF EXISTS admin_users_select ON admin_users;
CREATE POLICY admin_users_select ON admin_users FOR SELECT
  USING (auth.uid() = user_id OR public.is_studly_admin());

DROP POLICY IF EXISTS reports_admin_read ON reports;
CREATE POLICY reports_admin_read ON reports FOR SELECT
  USING (public.is_studly_admin());

DROP POLICY IF EXISTS reports_admin_update ON reports;
CREATE POLICY reports_admin_update ON reports FOR UPDATE
  USING (public.is_studly_super_admin())
  WITH CHECK (public.is_studly_super_admin());

DROP POLICY IF EXISTS profiles_admin_update ON profiles;
CREATE POLICY profiles_admin_update ON profiles FOR UPDATE
  USING (public.is_studly_super_admin())
  WITH CHECK (public.is_studly_super_admin());

-- Auto-grant super_admin to designated email on signup
CREATE OR REPLACE FUNCTION public.grant_studly_super_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lower(NEW.email) = 'quoreebadebayo@gmail.com' THEN
    INSERT INTO admin_users (user_id, role)
    VALUES (NEW.id, 'super_admin')
    ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_grant_studly_super_admin ON auth.users;
CREATE TRIGGER trg_grant_studly_super_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.grant_studly_super_admin();

-- Grant immediately if account already exists
INSERT INTO admin_users (user_id, role)
SELECT id, 'super_admin'
FROM auth.users
WHERE lower(email) = 'quoreebadebayo@gmail.com'
ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';
