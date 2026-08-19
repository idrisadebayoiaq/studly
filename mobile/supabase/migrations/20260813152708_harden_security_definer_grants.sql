-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813152708  Name: harden_security_definer_grants

ALTER FUNCTION public.update_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_new_user_prefs() SET search_path = public;
ALTER FUNCTION public.handle_new_user_settings() SET search_path = public;
ALTER FUNCTION public.handle_new_user_privacy() SET search_path = public;
ALTER FUNCTION public.handle_new_user_security() SET search_path = public;
ALTER FUNCTION public.send_welcome_notification() SET search_path = public;
ALTER FUNCTION public.update_post_like_count() SET search_path = public;
ALTER FUNCTION public.update_post_comment_count() SET search_path = public;
ALTER FUNCTION public.on_message_insert() SET search_path = public;
ALTER FUNCTION public.queue_report_for_moderation() SET search_path = public;
ALTER FUNCTION public.restore_expired_bans() SET search_path = public;
ALTER FUNCTION public.is_studly_admin() SET search_path = public;
ALTER FUNCTION public.is_studly_super_admin() SET search_path = public;
ALTER FUNCTION public.delete_own_account() SET search_path = public;
ALTER FUNCTION public.get_or_create_direct_conversation(uuid, uuid) SET search_path = public;
ALTER FUNCTION public.is_conversation_member(uuid, uuid) SET search_path = public;
ALTER FUNCTION public.lookup_user_id_by_email(text) SET search_path = public;
ALTER FUNCTION public.notify_all_users(text, text, text, jsonb) SET search_path = public;
ALTER FUNCTION public.add_studly_admin(text, text, jsonb) SET search_path = public;
ALTER FUNCTION public.grant_studly_super_admin() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public, auth, extensions;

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

GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_studly_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_studly_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_user_id_by_email(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_all_users(text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_studly_admin(text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.match_contact_hashes(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suggest_people(integer) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.grant_studly_super_admin() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.grant_studly_super_admin() TO service_role;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_prefs() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_settings() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_privacy() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_security() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.send_welcome_notification() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.update_post_like_count() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.update_post_comment_count() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.on_message_insert() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.queue_report_for_moderation() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.restore_expired_bans() FROM authenticated;
