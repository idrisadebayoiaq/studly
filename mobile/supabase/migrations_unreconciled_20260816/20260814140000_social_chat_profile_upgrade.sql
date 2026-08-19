-- Social, Chat, and Profile Upgrade

-- ---------------------------------------------------------------------------
-- Posts: qualified views + reposts
-- ---------------------------------------------------------------------------
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.post_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  viewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id text NOT NULL,
  watch_ms integer NOT NULL DEFAULT 0,
  qualified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, viewer_id, session_id)
);

CREATE INDEX IF NOT EXISTS idx_post_views_post ON public.post_views(post_id);
CREATE INDEX IF NOT EXISTS idx_post_views_qualified ON public.post_views(post_id) WHERE qualified = true;

CREATE TABLE IF NOT EXISTS public.post_reposts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_post_reposts_user ON public.post_reposts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_reposts_post ON public.post_reposts(post_id);

-- Feed attribution: repost events surfaced to followers/friends
CREATE TABLE IF NOT EXISTS public.feed_repost_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  repost_id uuid NOT NULL REFERENCES public.post_reposts(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  reposter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feed_repost_events_created ON public.feed_repost_events(created_at DESC);

-- ---------------------------------------------------------------------------
-- Chat message enhancements
-- ---------------------------------------------------------------------------
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_for_everyone boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS forward_from_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delivery_status text NOT NULL DEFAULT 'sent'
    CHECK (delivery_status IN ('pending', 'sent', 'delivered', 'read'));

ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_message_type_check;
ALTER TABLE public.messages ADD CONSTRAINT messages_message_type_check
  CHECK (message_type IN ('text', 'image', 'video', 'file', 'audio', 'system'));

ALTER TABLE public.message_media DROP CONSTRAINT IF EXISTS message_media_media_type_check;
ALTER TABLE public.message_media ADD CONSTRAINT message_media_media_type_check
  CHECK (media_type IN ('image', 'video', 'file', 'audio'));

ALTER TABLE public.message_media
  ADD COLUMN IF NOT EXISTS duration_ms integer,
  ADD COLUMN IF NOT EXISTS file_size bigint;

CREATE TABLE IF NOT EXISTS public.message_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delivered_at timestamptz,
  read_at timestamptz,
  UNIQUE (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.message_user_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.message_stars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);

ALTER TABLE public.conversation_members
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_muted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS draft_text text;

CREATE TABLE IF NOT EXISTS public.conversation_typing (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_typing boolean NOT NULL DEFAULT false,
  is_recording boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

-- ---------------------------------------------------------------------------
-- WhatsApp-style Status / Stories (24h)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.status_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  audience text NOT NULL DEFAULT 'contacts'
    CHECK (audience IN ('all', 'contacts', 'close_friends', 'custom')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE TABLE IF NOT EXISTS public.status_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status_update_id uuid NOT NULL REFERENCES public.status_updates(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('image', 'video', 'text')),
  media_url text,
  text_content text,
  background_color text,
  duration_ms integer DEFAULT 5000,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.status_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status_item_id uuid NOT NULL REFERENCES public.status_items(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (status_item_id, viewer_id)
);

CREATE TABLE IF NOT EXISTS public.status_mutes (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  muted_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, muted_user_id)
);

CREATE INDEX IF NOT EXISTS idx_status_updates_user ON public.status_updates(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_status_updates_expires ON public.status_updates(expires_at);

-- ---------------------------------------------------------------------------
-- Notification preference extensions
-- ---------------------------------------------------------------------------
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS reposts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS likes_on_reposts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS chat_receipts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS status_enabled boolean NOT NULL DEFAULT true;

-- ---------------------------------------------------------------------------
-- Privacy: secure field visibility RPC
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_profile_field_visibility(target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  viewer uuid := auth.uid();
  settings record;
  is_self boolean := viewer IS NOT NULL AND viewer = target_user_id;
  is_friend boolean := false;
  is_follower boolean := false;
BEGIN
  SELECT * INTO settings FROM privacy_settings WHERE user_id = target_user_id;

  IF NOT is_self AND viewer IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM friendships f
      WHERE (f.user_a = LEAST(viewer, target_user_id) AND f.user_b = GREATEST(viewer, target_user_id))
    ) INTO is_friend;
    SELECT EXISTS (
      SELECT 1 FROM follows WHERE follower_id = viewer AND following_id = target_user_id
    ) INTO is_follower;
  END IF;

  IF is_self THEN
    RETURN jsonb_build_object(
      'show_bio', true, 'show_school', true, 'show_department', true,
      'show_level', true, 'show_location', true, 'show_website', true, 'show_joined', true
    );
  END IF;

  IF settings IS NULL OR settings.profile_visibility = 'public' THEN
    RETURN jsonb_build_object(
      'show_bio', COALESCE(settings.show_bio, true),
      'show_school', COALESCE(settings.show_school, true),
      'show_department', true,
      'show_level', true,
      'show_location', true,
      'show_website', true,
      'show_joined', true
    );
  END IF;

  IF settings.profile_visibility = 'friends' AND NOT is_friend THEN
    RETURN jsonb_build_object(
      'show_bio', false, 'show_school', false, 'show_department', false,
      'show_level', false, 'show_location', false, 'show_website', false, 'show_joined', false
    );
  END IF;

  IF settings.profile_visibility = 'followers' AND NOT is_follower AND NOT is_friend THEN
    RETURN jsonb_build_object(
      'show_bio', false, 'show_school', false, 'show_department', false,
      'show_level', false, 'show_location', false, 'show_website', false, 'show_joined', false
    );
  END IF;

  RETURN jsonb_build_object(
    'show_bio', COALESCE(settings.show_bio, true),
    'show_school', COALESCE(settings.show_school, true),
    'show_department', true,
    'show_level', true,
    'show_location', true,
    'show_website', true,
    'show_joined', true
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Qualified post view RPC
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_qualified_post_view(
  p_post_id uuid,
  p_session_id text,
  p_watch_ms integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  viewer uuid := auth.uid();
  threshold_ms integer := 3000;
  qualified boolean := p_watch_ms >= threshold_ms;
  was_qualified boolean := false;
BEGIN
  IF p_session_id IS NULL OR length(trim(p_session_id)) = 0 THEN
    RAISE EXCEPTION 'session_id required';
  END IF;

  INSERT INTO post_views (post_id, viewer_id, session_id, watch_ms, qualified)
  VALUES (p_post_id, viewer, p_session_id, p_watch_ms, qualified)
  ON CONFLICT (post_id, viewer_id, session_id)
  DO UPDATE SET
    watch_ms = GREATEST(post_views.watch_ms, EXCLUDED.watch_ms),
    qualified = post_views.qualified OR EXCLUDED.qualified;

  SELECT pv.qualified INTO was_qualified
  FROM post_views pv
  WHERE pv.post_id = p_post_id
    AND pv.viewer_id IS NOT DISTINCT FROM viewer
    AND pv.session_id = p_session_id;

  IF was_qualified THEN
    UPDATE posts SET view_count = (
      SELECT count(*)::integer FROM post_views WHERE post_id = p_post_id AND qualified = true
    ) WHERE id = p_post_id;
  END IF;

  RETURN jsonb_build_object(
    'qualified', was_qualified,
    'view_count', (SELECT view_count FROM posts WHERE id = p_post_id)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Repost RPC with feed event + notification payload
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.toggle_post_repost(
  p_post_id uuid,
  p_caption text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  existing uuid;
  repost_row public.post_reposts%ROWTYPE;
  post_owner uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT user_id INTO post_owner FROM posts WHERE id = p_post_id;
  IF post_owner IS NULL THEN RAISE EXCEPTION 'Post not found'; END IF;

  SELECT id INTO existing FROM post_reposts WHERE post_id = p_post_id AND user_id = uid;

  IF existing IS NOT NULL THEN
    DELETE FROM post_reposts WHERE id = existing;
    DELETE FROM feed_repost_events WHERE repost_id = existing;
    RETURN jsonb_build_object('reposted', false);
  END IF;

  INSERT INTO post_reposts (post_id, user_id, caption)
  VALUES (p_post_id, uid, NULLIF(trim(p_caption), ''))
  RETURNING * INTO repost_row;

  INSERT INTO feed_repost_events (repost_id, post_id, reposter_id)
  VALUES (repost_row.id, p_post_id, uid);

  RETURN jsonb_build_object(
    'reposted', true,
    'repost_id', repost_row.id,
    'post_owner_id', post_owner
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Conversation summaries (scalable unread counts)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_conversation_summaries(p_user_id uuid DEFAULT auth.uid())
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    cm.conversation_id,
    (
      SELECT count(*)
      FROM messages m
      WHERE m.conversation_id = cm.conversation_id
        AND m.sender_id <> p_user_id
        AND m.deleted_for_everyone = false
        AND NOT EXISTS (
          SELECT 1 FROM message_user_deletions mud
          WHERE mud.message_id = m.id AND mud.user_id = p_user_id
        )
        AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)
    ) AS unread_count,
    lm.id,
    lm.content,
    lm.message_type,
    lm.sender_id,
    lm.created_at,
    cm.is_pinned,
    cm.is_archived,
    cm.is_muted,
    cm.draft_text
  FROM conversation_members cm
  LEFT JOIN LATERAL (
    SELECT m.*
    FROM messages m
    WHERE m.conversation_id = cm.conversation_id
      AND m.deleted_for_everyone = false
      AND NOT EXISTS (
        SELECT 1 FROM message_user_deletions mud
        WHERE mud.message_id = m.id AND mud.user_id = p_user_id
      )
    ORDER BY m.created_at DESC
    LIMIT 1
  ) lm ON true
  WHERE cm.user_id = p_user_id;
$$;

-- ---------------------------------------------------------------------------
-- Secure message send RPC
-- ---------------------------------------------------------------------------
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
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.is_conversation_member(p_conversation_id, uid) THEN
    RAISE EXCEPTION 'Not a conversation member';
  END IF;

  IF p_message_type NOT IN ('text', 'image', 'video', 'file', 'audio', 'system') THEN
    RAISE EXCEPTION 'Invalid message type';
  END IF;

  -- Block check for direct chats
  IF EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id = p_conversation_id AND c.type = 'direct'
  ) THEN
    SELECT EXISTS (
      SELECT 1
      FROM conversation_members cm
      JOIN blocked_users bu ON (
        (bu.blocker_id = uid AND bu.blocked_id = cm.user_id)
        OR (bu.blocker_id = cm.user_id AND bu.blocked_id = uid)
      )
      WHERE cm.conversation_id = p_conversation_id AND cm.user_id <> uid
    ) INTO blocked;
    IF blocked THEN RAISE EXCEPTION 'Cannot message this user'; END IF;
  END IF;

  INSERT INTO messages (
    conversation_id, sender_id, content, message_type,
    reply_to_id, forward_from_id, delivery_status
  )
  VALUES (
    p_conversation_id, uid, NULLIF(trim(p_content), ''), p_message_type,
    p_reply_to_id, p_forward_from_id, 'sent'
  )
  RETURNING id INTO msg_id;

  INSERT INTO message_receipts (message_id, user_id, delivered_at)
  SELECT msg_id, cm.user_id, CASE WHEN cm.user_id = uid THEN now() ELSE NULL END
  FROM conversation_members cm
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
  IF uid IS NULL THEN RETURN; END IF;
  UPDATE conversation_members
  SET last_read_at = now()
  WHERE conversation_id = p_conversation_id AND user_id = uid;

  UPDATE message_receipts mr
  SET read_at = now(), delivered_at = COALESCE(delivered_at, now())
  FROM messages m
  WHERE m.id = mr.message_id
    AND m.conversation_id = p_conversation_id
    AND mr.user_id = uid
    AND mr.read_at IS NULL
    AND m.sender_id <> uid;
END;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.post_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reposts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feed_repost_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_user_deletions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_stars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_typing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_mutes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS post_views_select ON public.post_views;
CREATE POLICY post_views_select ON public.post_views FOR SELECT
  USING (viewer_id = auth.uid() OR EXISTS (
    SELECT 1 FROM posts p WHERE p.id = post_views.post_id AND p.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS post_views_insert ON public.post_views;
CREATE POLICY post_views_insert ON public.post_views FOR INSERT
  WITH CHECK (viewer_id = auth.uid() OR viewer_id IS NULL);

DROP POLICY IF EXISTS post_reposts_select ON public.post_reposts;
CREATE POLICY post_reposts_select ON public.post_reposts FOR SELECT USING (true);

DROP POLICY IF EXISTS post_reposts_insert ON public.post_reposts;
CREATE POLICY post_reposts_insert ON public.post_reposts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS post_reposts_delete ON public.post_reposts;
CREATE POLICY post_reposts_delete ON public.post_reposts FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS feed_repost_events_select ON public.feed_repost_events;
CREATE POLICY feed_repost_events_select ON public.feed_repost_events FOR SELECT USING (true);

DROP POLICY IF EXISTS message_receipts_select ON public.message_receipts;
CREATE POLICY message_receipts_select ON public.message_receipts FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM messages m
    WHERE m.id = message_receipts.message_id
      AND public.is_conversation_member(m.conversation_id, auth.uid())
  ));

DROP POLICY IF EXISTS message_receipts_update ON public.message_receipts;
CREATE POLICY message_receipts_update ON public.message_receipts FOR UPDATE
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS message_user_deletions_all ON public.message_user_deletions;
CREATE POLICY message_user_deletions_all ON public.message_user_deletions FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS message_stars_all ON public.message_stars;
CREATE POLICY message_stars_all ON public.message_stars FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS conversation_typing_all ON public.conversation_typing;
CREATE POLICY conversation_typing_all ON public.conversation_typing FOR ALL
  USING (public.is_conversation_member(conversation_id, auth.uid()))
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS status_updates_select ON public.status_updates;
CREATE POLICY status_updates_select ON public.status_updates FOR SELECT
  USING (
    user_id = auth.uid()
    OR (expires_at > now() AND NOT EXISTS (
      SELECT 1 FROM status_mutes sm
      WHERE sm.user_id = auth.uid() AND sm.muted_user_id = status_updates.user_id
    ))
  );

DROP POLICY IF EXISTS status_updates_insert ON public.status_updates;
CREATE POLICY status_updates_insert ON public.status_updates FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS status_updates_delete ON public.status_updates;
CREATE POLICY status_updates_delete ON public.status_updates FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS status_items_select ON public.status_items;
CREATE POLICY status_items_select ON public.status_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM status_updates su
    WHERE su.id = status_items.status_update_id
      AND (su.user_id = auth.uid() OR su.expires_at > now())
  ));

DROP POLICY IF EXISTS status_items_insert ON public.status_items;
CREATE POLICY status_items_insert ON public.status_items FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM status_updates su
    WHERE su.id = status_items.status_update_id AND su.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS status_views_select ON public.status_views;
CREATE POLICY status_views_select ON public.status_views FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM status_items si
    JOIN status_updates su ON su.id = si.status_update_id
    WHERE si.id = status_views.status_item_id AND su.user_id = auth.uid()
  ) OR viewer_id = auth.uid());

DROP POLICY IF EXISTS status_views_insert ON public.status_views;
CREATE POLICY status_views_insert ON public.status_views FOR INSERT
  WITH CHECK (auth.uid() = viewer_id);

DROP POLICY IF EXISTS status_mutes_all ON public.status_mutes;
CREATE POLICY status_mutes_all ON public.status_mutes FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Realtime
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE conversation_typing; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE message_receipts; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

GRANT EXECUTE ON FUNCTION public.record_qualified_post_view(uuid, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_post_repost(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_conversation_summaries(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_chat_message(uuid, text, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_field_visibility(uuid) TO authenticated;
