-- Friend suggestions + contact matching + security hardening
-- Applied remotely as: friend_suggestions_and_security + harden_security_definer_grants

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS email_hash text,
  ADD COLUMN IF NOT EXISTS phone_hash text;

CREATE INDEX IF NOT EXISTS profiles_school_id_idx ON public.profiles (school_id);
CREATE INDEX IF NOT EXISTS profiles_department_idx ON public.profiles (lower(department));
CREATE INDEX IF NOT EXISTS profiles_location_idx ON public.profiles (lower(location));
CREATE INDEX IF NOT EXISTS profiles_email_hash_idx ON public.profiles (email_hash) WHERE email_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS profiles_phone_hash_idx ON public.profiles (phone_hash) WHERE phone_hash IS NOT NULL;

UPDATE public.profiles p
SET email_hash = encode(extensions.digest(lower(trim(u.email)), 'sha256'), 'hex')
FROM auth.users u
WHERE u.id = p.id
  AND u.email IS NOT NULL
  AND (p.email_hash IS NULL OR p.email_hash = '');

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, username, email_hash)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    LOWER(REPLACE(COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)), ' ', '_')) || '_' || SUBSTR(NEW.id::text, 1, 4),
    CASE
      WHEN NEW.email IS NULL THEN NULL
      ELSE encode(extensions.digest(lower(trim(NEW.email)), 'sha256'), 'hex')
    END
  );
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.match_contact_hashes(p_hashes text[])
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  location text,
  department text,
  course_level text,
  school_id uuid,
  reason text,
  score integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.bio,
    p.location,
    p.department,
    p.course_level,
    p.school_id,
    'In your contacts'::text AS reason,
    100 AS score
  FROM public.profiles p
  WHERE p.id <> auth.uid()
    AND coalesce(p.account_status, 'active') = 'active'
    AND (
      (p.email_hash IS NOT NULL AND p.email_hash = ANY (p_hashes))
      OR (p.phone_hash IS NOT NULL AND p.phone_hash = ANY (p_hashes))
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.blocked_users b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id = p.id)
         OR (b.blocker_id = p.id AND b.blocked_id = auth.uid())
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.friendships f
      WHERE (f.user_a = auth.uid() AND f.user_b = p.id)
         OR (f.user_a = p.id AND f.user_b = auth.uid())
    )
  ORDER BY p.display_name NULLS LAST
  LIMIT 50;
END;
$$;

CREATE OR REPLACE FUNCTION public.suggest_people(p_limit integer DEFAULT 30)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  location text,
  department text,
  course_level text,
  school_id uuid,
  reason text,
  score integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me public.profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO me FROM public.profiles WHERE profiles.id = auth.uid();

  RETURN QUERY
  WITH scored AS (
    SELECT
      p.id,
      p.username,
      p.display_name,
      p.avatar_url,
      p.bio,
      p.location,
      p.department,
      p.course_level,
      p.school_id,
      (
        CASE WHEN me.school_id IS NOT NULL AND p.school_id = me.school_id THEN 40 ELSE 0 END
        + CASE
            WHEN me.department IS NOT NULL AND length(trim(me.department)) > 0
              AND lower(coalesce(p.department, '')) = lower(me.department)
            THEN 25 ELSE 0
          END
        + CASE
            WHEN me.location IS NOT NULL AND length(trim(me.location)) > 0
              AND (
                lower(coalesce(p.location, '')) = lower(me.location)
                OR lower(coalesce(p.location, '')) LIKE '%' || lower(me.location) || '%'
                OR lower(me.location) LIKE '%' || lower(coalesce(p.location, '')) || '%'
              )
            THEN 20 ELSE 0
          END
        + CASE
            WHEN me.course_level IS NOT NULL AND length(trim(me.course_level)) > 0
              AND lower(coalesce(p.course_level, '')) = lower(me.course_level)
            THEN 10 ELSE 0
          END
      )::integer AS score,
      trim(both ', ' FROM concat_ws(', ',
        CASE WHEN me.school_id IS NOT NULL AND p.school_id = me.school_id THEN 'Same school' END,
        CASE WHEN me.department IS NOT NULL AND length(trim(me.department)) > 0
              AND lower(coalesce(p.department, '')) = lower(me.department) THEN 'Same department' END,
        CASE WHEN me.location IS NOT NULL AND length(trim(me.location)) > 0
              AND (
                lower(coalesce(p.location, '')) = lower(me.location)
                OR lower(coalesce(p.location, '')) LIKE '%' || lower(me.location) || '%'
                OR lower(me.location) LIKE '%' || lower(coalesce(p.location, '')) || '%'
              ) THEN 'Nearby / same location' END,
        CASE WHEN me.course_level IS NOT NULL AND length(trim(me.course_level)) > 0
              AND lower(coalesce(p.course_level, '')) = lower(me.course_level) THEN 'Same course level' END
      )) AS reason
    FROM public.profiles p
    WHERE p.id <> auth.uid()
      AND coalesce(p.account_status, 'active') = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM public.blocked_users b
        WHERE (b.blocker_id = auth.uid() AND b.blocked_id = p.id)
           OR (b.blocker_id = p.id AND b.blocked_id = auth.uid())
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.friendships f
        WHERE (f.user_a = auth.uid() AND f.user_b = p.id)
           OR (f.user_a = p.id AND f.user_b = auth.uid())
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.friend_requests fr
        WHERE fr.status = 'pending'
          AND (
            (fr.sender_id = auth.uid() AND fr.receiver_id = p.id)
            OR (fr.sender_id = p.id AND fr.receiver_id = auth.uid())
          )
      )
  )
  SELECT s.id, s.username, s.display_name, s.avatar_url, s.bio, s.location, s.department, s.course_level, s.school_id, s.reason, s.score
  FROM scored s
  WHERE s.score > 0
  ORDER BY s.score DESC, s.display_name NULLS LAST
  LIMIT GREATEST(1, LEAST(coalesce(p_limit, 30), 50));
END;
$$;

-- Harden search_path + revoke anon EXECUTE on SECURITY DEFINER functions
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT oid::regprocedure AS sig
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND prosecdef
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', r.sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM anon', r.sig);
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION public.match_contact_hashes(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suggest_people(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_studly_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_studly_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_user_id_by_email(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_all_users(text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_studly_admin(text, text, jsonb) TO authenticated;
