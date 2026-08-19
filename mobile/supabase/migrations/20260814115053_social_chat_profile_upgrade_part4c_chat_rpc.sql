-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814115053  Name: social_chat_profile_upgrade_part4c_chat_rpc

CREATE OR REPLACE FUNCTION public.get_conversation_summaries(p_user_id uuid DEFAULT auth.uid())
RETURNS TABLE (conversation_id uuid, unread_count bigint, last_message_id uuid, last_message_content text, last_message_type text, last_message_sender_id uuid, last_message_at timestamptz, is_pinned boolean, is_archived boolean, is_muted boolean, draft_text text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cm.conversation_id,
    (SELECT count(*) FROM messages m WHERE m.conversation_id = cm.conversation_id AND m.sender_id <> p_user_id AND m.deleted_for_everyone = false AND NOT EXISTS (SELECT 1 FROM message_user_deletions mud WHERE mud.message_id = m.id AND mud.user_id = p_user_id) AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)) AS unread_count,
    lm.id, lm.content, lm.message_type, lm.sender_id, lm.created_at, cm.is_pinned, cm.is_archived, cm.is_muted, cm.draft_text
  FROM conversation_members cm
  LEFT JOIN LATERAL (SELECT m.* FROM messages m WHERE m.conversation_id = cm.conversation_id AND m.deleted_for_everyone = false AND NOT EXISTS (SELECT 1 FROM message_user_deletions mud WHERE mud.message_id = m.id AND mud.user_id = p_user_id) ORDER BY m.created_at DESC LIMIT 1) lm ON true
  WHERE cm.user_id = p_user_id;
$$;
CREATE OR REPLACE FUNCTION public.send_chat_message(p_conversation_id uuid, p_content text DEFAULT NULL, p_message_type text DEFAULT 'text', p_reply_to_id uuid DEFAULT NULL, p_forward_from_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); msg_id uuid; blocked boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.is_conversation_member(p_conversation_id, uid) THEN RAISE EXCEPTION 'Not a conversation member'; END IF;
  IF p_message_type NOT IN ('text', 'image', 'video', 'file', 'audio', 'system') THEN RAISE EXCEPTION 'Invalid message type'; END IF;
  IF EXISTS (SELECT 1 FROM conversations c WHERE c.id = p_conversation_id AND c.type = 'direct') THEN
    SELECT EXISTS (SELECT 1 FROM conversation_members cm JOIN blocked_users bu ON ((bu.blocker_id = uid AND bu.blocked_id = cm.user_id) OR (bu.blocker_id = cm.user_id AND bu.blocked_id = uid)) WHERE cm.conversation_id = p_conversation_id AND cm.user_id <> uid) INTO blocked;
    IF blocked THEN RAISE EXCEPTION 'Cannot message this user'; END IF;
  END IF;
  INSERT INTO messages (conversation_id, sender_id, content, message_type, reply_to_id, forward_from_id, delivery_status) VALUES (p_conversation_id, uid, NULLIF(trim(p_content), ''), p_message_type, p_reply_to_id, p_forward_from_id, 'sent') RETURNING id INTO msg_id;
  INSERT INTO message_receipts (message_id, user_id, delivered_at) SELECT msg_id, cm.user_id, CASE WHEN cm.user_id = uid THEN now() ELSE NULL END FROM conversation_members cm WHERE cm.conversation_id = p_conversation_id;
  RETURN msg_id;
END; $$;
CREATE OR REPLACE FUNCTION public.mark_messages_read(p_conversation_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN; END IF;
  UPDATE conversation_members SET last_read_at = now() WHERE conversation_id = p_conversation_id AND user_id = uid;
  UPDATE message_receipts mr SET read_at = now(), delivered_at = COALESCE(delivered_at, now()) FROM messages m WHERE m.id = mr.message_id AND m.conversation_id = p_conversation_id AND mr.user_id = uid AND mr.read_at IS NULL AND m.sender_id <> uid;
END; $$;
GRANT EXECUTE ON FUNCTION public.record_qualified_post_view(uuid, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_post_repost(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_conversation_summaries(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_field_visibility(uuid) TO authenticated;
