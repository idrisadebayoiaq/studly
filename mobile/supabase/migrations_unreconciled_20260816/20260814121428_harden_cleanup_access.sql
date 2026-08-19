-- Explicit deny policy documents that system secrets are service-only and
-- satisfies tooling that flags RLS tables without policies.
DROP POLICY IF EXISTS system_secrets_deny_clients ON public.system_secrets;
CREATE POLICY system_secrets_deny_clients ON public.system_secrets
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- SECURITY DEFINER RPCs must never inherit PostgreSQL's default PUBLIC
-- execute grant. Authenticated access is granted only where the mobile app
-- calls the RPC directly.
REVOKE ALL ON FUNCTION public.get_conversation_summaries(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_profile_field_visibility(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_messages_read(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.toggle_post_repost(uuid, text)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_conversation_summaries(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_field_visibility(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_post_repost(uuid, text)
  TO authenticated;
