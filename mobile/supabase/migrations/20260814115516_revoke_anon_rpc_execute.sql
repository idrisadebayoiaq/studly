-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814115516  Name: revoke_anon_rpc_execute

REVOKE EXECUTE ON FUNCTION public.get_conversation_summaries(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_profile_field_visibility(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.mark_messages_read(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.record_qualified_post_view(uuid, text, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.toggle_post_repost(uuid, text) FROM anon;
