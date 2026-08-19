-- Phase 2 security gate.
-- Keeps existing APIs compatible while binding every privileged action to auth.uid().

CREATE OR REPLACE FUNCTION public.is_conversation_member(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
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

REVOKE ALL ON FUNCTION public.is_conversation_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_conversation_summaries(
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS TABLE (
  conversation_id uuid,
  unread_count bigint,
  last_message_id uuid,
  last_message_content text,
  last_message_type text,
  last_message_sender_id uuid,
  last_message_at timestamptz,
  is_pinned boolean,
  is_archived boolean,
  is_muted boolean,
  draft_text text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller uuid := auth.uid();
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_user_id IS NOT NULL AND p_user_id <> caller THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    cm.conversation_id,
    (
      SELECT count(*)
      FROM public.messages m
      WHERE m.conversation_id = cm.conversation_id
        AND m.sender_id <> caller
        AND m.deleted_for_everyone = false
        AND NOT EXISTS (
          SELECT 1
          FROM public.message_user_deletions mud
          WHERE mud.message_id = m.id
            AND mud.user_id = caller
        )
        AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)
    ),
    lm.id,
    lm.content,
    lm.message_type,
    lm.sender_id,
    lm.created_at,
    cm.is_pinned,
    cm.is_archived,
    cm.is_muted,
    cm.draft_text
  FROM public.conversation_members cm
  LEFT JOIN LATERAL (
    SELECT m.*
    FROM public.messages m
    WHERE m.conversation_id = cm.conversation_id
      AND m.deleted_for_everyone = false
      AND NOT EXISTS (
        SELECT 1
        FROM public.message_user_deletions mud
        WHERE mud.message_id = m.id
          AND mud.user_id = caller
      )
    ORDER BY m.created_at DESC
    LIMIT 1
  ) lm ON true
  WHERE cm.user_id = caller;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_chat_message(
  p_conversation_id uuid,
  p_content text DEFAULT NULL,
  p_message_type text DEFAULT 'text',
  p_reply_to_id uuid DEFAULT NULL,
  p_forward_from_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  msg_id uuid;
  blocked boolean;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.is_conversation_member(p_conversation_id, uid) THEN
    RAISE EXCEPTION 'Not a conversation member';
  END IF;
  IF p_message_type NOT IN ('text', 'image', 'video', 'file', 'audio') THEN
    RAISE EXCEPTION 'Invalid message type';
  END IF;
  IF p_message_type = 'text' AND NULLIF(trim(p_content), '') IS NULL THEN
    RAISE EXCEPTION 'Text messages require content';
  END IF;
  IF p_reply_to_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.messages
    WHERE id = p_reply_to_id AND conversation_id = p_conversation_id
  ) THEN
    RAISE EXCEPTION 'Invalid reply target';
  END IF;
  IF p_forward_from_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.messages
    WHERE id = p_forward_from_id
      AND public.is_conversation_member(conversation_id, uid)
  ) THEN
    RAISE EXCEPTION 'Invalid forward source';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.conversations
    WHERE id = p_conversation_id AND type = 'direct'
  ) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.conversation_members cm
      JOIN public.blocked_users bu
        ON (
          (bu.blocker_id = uid AND bu.blocked_id = cm.user_id)
          OR (bu.blocker_id = cm.user_id AND bu.blocked_id = uid)
        )
      WHERE cm.conversation_id = p_conversation_id
        AND cm.user_id <> uid
    ) INTO blocked;
    IF blocked THEN
      RAISE EXCEPTION 'Cannot message this user';
    END IF;
  END IF;

  INSERT INTO public.messages (
    conversation_id,
    sender_id,
    content,
    message_type,
    reply_to_id,
    forward_from_id,
    delivery_status
  )
  VALUES (
    p_conversation_id,
    uid,
    NULLIF(trim(p_content), ''),
    p_message_type,
    p_reply_to_id,
    p_forward_from_id,
    'sent'
  )
  RETURNING id INTO msg_id;

  INSERT INTO public.message_receipts (message_id, user_id, delivered_at)
  SELECT msg_id, cm.user_id, CASE WHEN cm.user_id = uid THEN now() ELSE NULL END
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id;

  RETURN msg_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_messages_read(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR NOT public.is_conversation_member(p_conversation_id, uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.conversation_members
  SET last_read_at = now()
  WHERE conversation_id = p_conversation_id
    AND user_id = uid;

  UPDATE public.message_receipts mr
  SET read_at = now(),
      delivered_at = COALESCE(delivered_at, now())
  FROM public.messages m
  WHERE m.id = mr.message_id
    AND m.conversation_id = p_conversation_id
    AND mr.user_id = uid
    AND mr.read_at IS NULL
    AND m.sender_id <> uid;
END;
$$;

REVOKE ALL ON FUNCTION public.get_conversation_summaries(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_messages_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_conversation_summaries(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid) TO authenticated;

-- The base profile row is private. Directory lookups use a constrained SECURITY DEFINER RPC.
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin
ON public.profiles
FOR SELECT
TO authenticated
USING (id = auth.uid() OR public.is_studly_admin());

CREATE OR REPLACE FUNCTION public.get_directory_profiles(p_ids uuid[] DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  school_id uuid,
  department text,
  course_level text,
  account_status text,
  schools jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

CREATE OR REPLACE FUNCTION public.is_username_taken(
  p_username text,
  p_exclude_user_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE username = lower(trim(p_username))
      AND (p_exclude_user_id IS NULL OR id <> p_exclude_user_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.search_directory_profiles(
  p_query text,
  p_exclude_user_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 30
)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  school_id uuid,
  department text,
  course_level text,
  account_status text,
  schools jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.get_directory_profiles(NULL)
  WHERE (p_exclude_user_id IS NULL OR id <> p_exclude_user_id)
    AND (
      username ILIKE '%' || trim(p_query) || '%'
      OR display_name ILIKE '%' || trim(p_query) || '%'
    )
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 30), 50));
$$;

REVOKE ALL ON FUNCTION public.get_directory_profiles(uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_username_taken(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.search_directory_profiles(text, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_directory_profiles(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_username_taken(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_directory_profiles(text, uuid, integer) TO authenticated;

-- Chat files are private and readable only by their owner or a conversation member.
UPDATE storage.buckets
SET public = false
WHERE id = 'chat-media';

DROP POLICY IF EXISTS chat_media_select ON storage.objects;
CREATE POLICY chat_media_select
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat-media'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR owner_id = auth.uid()::text
    OR EXISTS (
      SELECT 1
      FROM public.media_assets ma
      WHERE ma.bucket = 'chat-media'
        AND ma.storage_path = storage.objects.name
        AND public.is_conversation_member(ma.conversation_id, auth.uid())
    )
  )
);

DROP POLICY IF EXISTS chat_media_insert ON storage.objects;
CREATE POLICY chat_media_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'chat-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS chat_media_update ON storage.objects;
CREATE POLICY chat_media_update
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'chat-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'chat-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS chat_media_delete ON storage.objects;
CREATE POLICY chat_media_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'chat-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Community media remains readable during migration, but arbitrary mutation is closed.
DROP POLICY IF EXISTS "Users can upload community media" ON storage.objects;
DROP POLICY IF EXISTS "Users can update community media" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete community media" ON storage.objects;

CREATE POLICY community_media_insert_own
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'community-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY community_media_update_own
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'community-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'community-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY community_media_delete_own
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'community-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
