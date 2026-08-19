-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814121448  Name: harden_cleanup_access

DROP POLICY IF EXISTS system_secrets_deny_clients ON public.system_secrets;
CREATE POLICY system_secrets_deny_clients ON public.system_secrets FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON FUNCTION public.get_conversation_summaries(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_profile_field_visibility(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_messages_read(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.toggle_post_repost(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_conversation_summaries(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_field_visibility(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_post_repost(uuid, text) TO authenticated;
