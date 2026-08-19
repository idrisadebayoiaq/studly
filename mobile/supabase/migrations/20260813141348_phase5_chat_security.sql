-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813141348  Name: phase5_chat_security

CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(user_a uuid, user_b uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  conv_id uuid;
  caller uuid := auth.uid();
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF caller <> user_a AND caller <> user_b THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF user_a = user_b THEN
    RAISE EXCEPTION 'Cannot create direct chat with yourself';
  END IF;

  SELECT c.id INTO conv_id
  FROM conversations c
  WHERE c.type = 'direct'
    AND EXISTS (SELECT 1 FROM conversation_members cm WHERE cm.conversation_id = c.id AND cm.user_id = user_a)
    AND EXISTS (SELECT 1 FROM conversation_members cm WHERE cm.conversation_id = c.id AND cm.user_id = user_b)
    AND (SELECT count(*) FROM conversation_members cm WHERE cm.conversation_id = c.id) = 2
  LIMIT 1;

  IF conv_id IS NOT NULL THEN
    RETURN conv_id;
  END IF;

  INSERT INTO conversations (type, created_by) VALUES ('direct', caller) RETURNING id INTO conv_id;
  INSERT INTO conversation_members (conversation_id, user_id, role) VALUES
    (conv_id, user_a, 'member'),
    (conv_id, user_b, 'member');
  RETURN conv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_direct_conversation(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_or_create_direct_conversation(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.is_conversation_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_conversation_member(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) TO authenticated;
