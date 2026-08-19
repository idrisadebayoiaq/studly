-- Phase 5: Chat, community join requests, message reporting

-- Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('direct', 'group')),
  title text,
  avatar_url text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  community_id uuid REFERENCES communities(id) ON DELETE SET NULL,
  last_message_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversation_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  last_read_at timestamptz,
  joined_at timestamptz DEFAULT now(),
  UNIQUE (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text,
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file', 'system')),
  reply_to_id uuid REFERENCES messages(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS message_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  media_url text NOT NULL,
  media_type text NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video', 'file')),
  file_name text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS community_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (community_id, user_id)
);

ALTER TABLE reports ADD COLUMN IF NOT EXISTS reported_message_id uuid REFERENCES messages(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_conversation_members_user ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON conversations(last_message_at DESC);

-- Helper: check conversation membership (used in RLS)
CREATE OR REPLACE FUNCTION public.is_conversation_member(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM conversation_members
    WHERE conversation_id = conv_id AND user_id = uid
  );
$$;

-- Update conversation timestamp when a message is sent
CREATE OR REPLACE FUNCTION public.on_message_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE conversations
  SET last_message_at = NEW.created_at, updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_insert ON messages;
CREATE TRIGGER trg_message_insert
  AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION public.on_message_insert();

-- Get or create a direct conversation between two users
CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(user_a uuid, user_b uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  conv_id uuid;
BEGIN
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

  INSERT INTO conversations (type, created_by) VALUES ('direct', user_a) RETURNING id INTO conv_id;
  INSERT INTO conversation_members (conversation_id, user_id, role) VALUES
    (conv_id, user_a, 'member'),
    (conv_id, user_b, 'member');
  RETURN conv_id;
END;
$$;

-- RLS
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_join_requests ENABLE ROW LEVEL SECURITY;

-- Conversations
CREATE POLICY conversations_select ON conversations FOR SELECT
  USING (public.is_conversation_member(id, auth.uid()));

CREATE POLICY conversations_insert ON conversations FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY conversations_update ON conversations FOR UPDATE
  USING (public.is_conversation_member(id, auth.uid()));

-- Conversation members
CREATE POLICY conv_members_select ON conversation_members FOR SELECT
  USING (public.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY conv_members_insert ON conversation_members FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
        AND cm.user_id = auth.uid()
        AND cm.role = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_members.conversation_id
        AND c.created_by = auth.uid()
        AND NOT EXISTS (SELECT 1 FROM conversation_members cm2 WHERE cm2.conversation_id = c.id)
    )
  );

CREATE POLICY conv_members_delete ON conversation_members FOR DELETE
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
        AND cm.user_id = auth.uid()
        AND cm.role = 'admin'
    )
  );

CREATE POLICY conv_members_update ON conversation_members FOR UPDATE
  USING (public.is_conversation_member(conversation_id, auth.uid()));

-- Messages
CREATE POLICY messages_select ON messages FOR SELECT
  USING (public.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY messages_insert ON messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

CREATE POLICY messages_update ON messages FOR UPDATE
  USING (auth.uid() = sender_id);

CREATE POLICY messages_delete ON messages FOR DELETE
  USING (auth.uid() = sender_id);

-- Message media
CREATE POLICY message_media_select ON message_media FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM messages m
    WHERE m.id = message_media.message_id
      AND public.is_conversation_member(m.conversation_id, auth.uid())
  ));

CREATE POLICY message_media_insert ON message_media FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM messages m
    WHERE m.id = message_media.message_id
      AND m.sender_id = auth.uid()
  ));

-- Message reactions
CREATE POLICY message_reactions_select ON message_reactions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM messages m
    WHERE m.id = message_reactions.message_id
      AND public.is_conversation_member(m.conversation_id, auth.uid())
  ));

CREATE POLICY message_reactions_insert ON message_reactions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY message_reactions_delete ON message_reactions FOR DELETE
  USING (auth.uid() = user_id);

-- Community join requests
CREATE POLICY join_requests_select ON community_join_requests FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM community_members cm
      WHERE cm.community_id = community_join_requests.community_id
        AND cm.user_id = auth.uid()
        AND cm.role IN ('owner', 'admin', 'moderator')
    )
  );

CREATE POLICY join_requests_insert ON community_join_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY join_requests_update ON community_join_requests FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM community_members cm
    WHERE cm.community_id = community_join_requests.community_id
      AND cm.user_id = auth.uid()
      AND cm.role IN ('owner', 'admin', 'moderator')
  ));

-- Storage bucket for chat media
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-media', 'chat-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY chat_media_select ON storage.objects FOR SELECT
  USING (bucket_id = 'chat-media');

CREATE POLICY chat_media_insert ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'chat-media' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Enable realtime (ignore if already added)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid, uuid) TO authenticated;

