-- Phase 8: account self-deletion for privacy compliance

CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Anonymize / remove user-owned social content first where needed
  DELETE FROM announcement_replies WHERE user_id = uid;
  DELETE FROM account_appeals WHERE user_id = uid;
  DELETE FROM reports WHERE reporter_id = uid;
  DELETE FROM posts WHERE user_id = uid;
  DELETE FROM post_comments WHERE user_id = uid;
  DELETE FROM messages WHERE sender_id = uid;
  DELETE FROM private_items WHERE user_id = uid;
  DELETE FROM admin_users WHERE user_id = uid;

  -- Profile cascade should clear most owned rows; wipe PII first
  UPDATE profiles
  SET
    display_name = 'Deleted User',
    username = 'deleted_' || substr(replace(uid::text, '-', ''), 1, 12),
    bio = null,
    avatar_url = null,
    banner_url = null,
    location = null,
    department = null,
    course_level = null,
    website = null,
    account_status = 'suspended',
    ban_reason = 'Account deleted by user',
    banned_until = null
  WHERE id = uid;

  DELETE FROM profiles WHERE id = uid;

  -- Remove auth user (requires ownership by superuser / security definer)
  DELETE FROM auth.users WHERE id = uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
