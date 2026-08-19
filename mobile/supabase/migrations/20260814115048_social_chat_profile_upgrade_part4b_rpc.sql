-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814115048  Name: social_chat_profile_upgrade_part4b_rpc

CREATE OR REPLACE FUNCTION public.record_qualified_post_view(p_post_id uuid, p_session_id text, p_watch_ms integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE viewer uuid := auth.uid(); threshold_ms integer := 3000; qualified boolean := p_watch_ms >= threshold_ms; was_qualified boolean := false;
BEGIN
  IF p_session_id IS NULL OR length(trim(p_session_id)) = 0 THEN RAISE EXCEPTION 'session_id required'; END IF;
  INSERT INTO post_views (post_id, viewer_id, session_id, watch_ms, qualified) VALUES (p_post_id, viewer, p_session_id, p_watch_ms, qualified)
  ON CONFLICT (post_id, viewer_id, session_id) DO UPDATE SET watch_ms = GREATEST(post_views.watch_ms, EXCLUDED.watch_ms), qualified = post_views.qualified OR EXCLUDED.qualified;
  SELECT pv.qualified INTO was_qualified FROM post_views pv WHERE pv.post_id = p_post_id AND pv.viewer_id IS NOT DISTINCT FROM viewer AND pv.session_id = p_session_id;
  IF was_qualified THEN UPDATE posts SET view_count = (SELECT count(*)::integer FROM post_views WHERE post_id = p_post_id AND qualified = true) WHERE id = p_post_id; END IF;
  RETURN jsonb_build_object('qualified', was_qualified, 'view_count', (SELECT view_count FROM posts WHERE id = p_post_id));
END; $$;
CREATE OR REPLACE FUNCTION public.toggle_post_repost(p_post_id uuid, p_caption text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); existing uuid; repost_row public.post_reposts%ROWTYPE; post_owner uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT user_id INTO post_owner FROM posts WHERE id = p_post_id; IF post_owner IS NULL THEN RAISE EXCEPTION 'Post not found'; END IF;
  SELECT id INTO existing FROM post_reposts WHERE post_id = p_post_id AND user_id = uid;
  IF existing IS NOT NULL THEN DELETE FROM post_reposts WHERE id = existing; DELETE FROM feed_repost_events WHERE repost_id = existing; RETURN jsonb_build_object('reposted', false); END IF;
  INSERT INTO post_reposts (post_id, user_id, caption) VALUES (p_post_id, uid, NULLIF(trim(p_caption), '')) RETURNING * INTO repost_row;
  INSERT INTO feed_repost_events (repost_id, post_id, reposter_id) VALUES (repost_row.id, p_post_id, uid);
  RETURN jsonb_build_object('reposted', true, 'repost_id', repost_row.id, 'post_owner_id', post_owner);
END; $$;
