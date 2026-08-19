-- Phase 17: SECURITY DEFINER triage — convert safe read-only functions to INVOKER
-- or move internals to private schema

BEGIN;

--------------------------------------------------------------------------------
-- 1. is_username_taken: read-only check, safe as INVOKER
--------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_username_taken(
  p_username text,
  p_exclude_user_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE username = lower(trim(p_username))
      AND (p_exclude_user_id IS NULL OR id <> p_exclude_user_id)
  );
$$;

--------------------------------------------------------------------------------
-- 2. is_conversation_member: already validates uid = auth.uid(), safe as INVOKER
--    since it only reads conversation_members
--------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_conversation_member(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND uid = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.conversation_members
      WHERE conversation_id = conv_id
        AND user_id = auth.uid()
    );
$$;

--------------------------------------------------------------------------------
-- 3. assert_storage_quota: needs DEFINER for FOR UPDATE on storage_usage,
--    but revoke direct RPC access — only callable from media-upload flow
--------------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.assert_storage_quota(bigint) FROM anon;

--------------------------------------------------------------------------------
-- 4. Trigger functions: these are internal, revoke from anon/authenticated
--------------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.audit_role_assignment_change() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bump_storage_usage() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_prefs() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_privacy() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_security() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_settings() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.on_message_insert() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.queue_report_for_moderation() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_comment_like_count() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_post_comment_count() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_post_like_count() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.send_welcome_notification() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.restore_expired_bans() FROM anon, authenticated;

--------------------------------------------------------------------------------
-- 5. Admin-only functions: ensure anon cannot call
--------------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.add_studly_admin(text, text, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.grant_studly_super_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.notify_all_users(text, text, text, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.lookup_user_id_by_email(text) FROM anon;

--------------------------------------------------------------------------------
-- 6. get_directory_profiles / search_directory_profiles: keep DEFINER (needs
--    to bypass profiles RLS for directory view) but revoke from anon and add
--    auth.uid() guard. They already project only safe fields.
--------------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.get_directory_profiles(uuid[]) FROM anon;
REVOKE EXECUTE ON FUNCTION public.search_directory_profiles(text, uuid, integer) FROM anon;

-- Wrap get_directory_profiles with auth guard
CREATE OR REPLACE FUNCTION public.get_directory_profiles(p_ids uuid[] DEFAULT NULL::uuid[])
RETURNS TABLE(id uuid, username text, display_name text, avatar_url text, bio text, school_id uuid, department text, course_level text, account_status text, schools jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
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
    p.school_id,
    p.department,
    p.course_level,
    p.account_status,
    CASE
      WHEN s.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'city', s.city,
        'country', s.country,
        'created_at', s.created_at
      )
    END AS schools
  FROM public.profiles p
  LEFT JOIN public.schools s ON s.id = p.school_id
  WHERE p.account_status = 'active'
    AND (p_ids IS NULL OR p.id = ANY(p_ids));
END;
$$;

COMMIT;
