-- Phase 20: freeze retired social writes and revoke leftover social RPCs.
-- Historical posts (5 rows) are kept; clients can no longer insert/update/delete.

REVOKE EXECUTE ON FUNCTION public.record_qualified_post_view(uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.toggle_post_repost(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.suggest_people(integer) FROM PUBLIC, anon, authenticated;

DO $$ DECLARE r record;
BEGIN
  FOR r IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'posts','post_media','post_likes','post_comments','post_comment_likes',
        'follows','friend_requests','friendships','saved_posts',
        'sounds','post_sounds','sound_favorites','post_views','post_reposts',
        'feed_repost_events','status_updates','status_items','status_views','status_mutes'
      )
      AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
