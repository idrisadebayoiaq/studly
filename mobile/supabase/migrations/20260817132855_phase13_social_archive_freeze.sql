-- Phase 13: archive legacy social data, verify checksums, and freeze writes.

CREATE SCHEMA IF NOT EXISTS archive;
REVOKE ALL ON SCHEMA archive FROM PUBLIC;
GRANT USAGE ON SCHEMA archive TO service_role;

CREATE TABLE archive.legacy_social_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_key text NOT NULL UNIQUE,
  source_table text NOT NULL,
  row_count bigint NOT NULL CHECK (row_count >= 0),
  payload jsonb NOT NULL,
  checksum text NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE archive.legacy_social_snapshots FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE archive.legacy_social_snapshots TO service_role;

CREATE OR REPLACE FUNCTION private.archive_legacy_social_table(
  p_snapshot_key text,
  p_source_table regclass
)
RETURNS archive.legacy_social_snapshots
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, archive
AS $$
DECLARE
  v_count bigint;
  v_payload jsonb;
  v_checksum text;
  v_result archive.legacy_social_snapshots;
BEGIN
  EXECUTE format('SELECT count(*) FROM %s', p_source_table) INTO v_count;
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) FROM %s t', p_source_table)
    INTO v_payload;
  v_checksum := encode(extensions.digest(v_payload::text, 'sha256'), 'hex');

  INSERT INTO archive.legacy_social_snapshots (
    snapshot_key,
    source_table,
    row_count,
    payload,
    checksum
  )
  VALUES (
    p_snapshot_key,
    p_source_table::text,
    v_count,
    v_payload,
    v_checksum
  )
  ON CONFLICT (snapshot_key) DO UPDATE
  SET
    source_table = EXCLUDED.source_table,
    row_count = EXCLUDED.row_count,
    payload = EXCLUDED.payload,
    checksum = EXCLUDED.checksum,
    archived_at = now()
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.verify_legacy_social_archive()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, archive
AS $$
DECLARE
  v_expected jsonb := '[
    {"key":"posts","table":"public.posts"},
    {"key":"follows","table":"public.follows"},
    {"key":"friend_requests","table":"public.friend_requests"},
    {"key":"friendships","table":"public.friendships"},
    {"key":"status_updates","table":"public.status_updates"},
    {"key":"status_items","table":"public.status_items"}
  ]'::jsonb;
  v_item jsonb;
  v_live_count bigint;
  v_snapshot archive.legacy_social_snapshots;
  v_results jsonb := '[]'::jsonb;
BEGIN
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_expected)
  LOOP
    EXECUTE format(
      'SELECT count(*) FROM %s',
      (v_item ->> 'table')::regclass
    ) INTO v_live_count;

    SELECT *
    INTO v_snapshot
    FROM archive.legacy_social_snapshots
    WHERE snapshot_key = v_item ->> 'key';

    v_results := v_results || jsonb_build_array(
      jsonb_build_object(
        'snapshot_key', v_item ->> 'key',
        'source_table', v_item ->> 'table',
        'live_count', v_live_count,
        'archived_count', coalesce(v_snapshot.row_count, -1),
        'checksum', v_snapshot.checksum,
        'verified', v_snapshot.id IS NOT NULL AND v_snapshot.row_count = v_live_count
      )
    );
  END LOOP;

  RETURN jsonb_build_object(
    'verified_at', now(),
    'snapshots', v_results,
    'all_verified', NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(v_results) item
      WHERE coalesce((item ->> 'verified')::boolean, false) = false
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.reject_legacy_social_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  RAISE EXCEPTION 'Legacy social writes are frozen. Use academic community and scoped chat instead.';
END;
$$;

DO $$
DECLARE
  v_table regclass;
BEGIN
  PERFORM private.archive_legacy_social_table('posts', 'public.posts'::regclass);
  PERFORM private.archive_legacy_social_table('follows', 'public.follows'::regclass);
  PERFORM private.archive_legacy_social_table('friend_requests', 'public.friend_requests'::regclass);
  PERFORM private.archive_legacy_social_table('friendships', 'public.friendships'::regclass);
  PERFORM private.archive_legacy_social_table('status_updates', 'public.status_updates'::regclass);
  PERFORM private.archive_legacy_social_table('status_items', 'public.status_items'::regclass);

  FOREACH v_table IN ARRAY ARRAY[
    'public.posts'::regclass,
    'public.post_media'::regclass,
    'public.post_likes'::regclass,
    'public.post_comments'::regclass,
    'public.post_comment_likes'::regclass,
    'public.follows'::regclass,
    'public.friend_requests'::regclass,
    'public.friendships'::regclass,
    'public.saved_posts'::regclass,
    'public.post_reposts'::regclass,
    'public.post_views'::regclass,
    'public.status_updates'::regclass,
    'public.status_items'::regclass,
    'public.status_views'::regclass,
    'public.status_mutes'::regclass
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS freeze_legacy_social_writes ON %s', v_table);
    EXECUTE format(
      'CREATE TRIGGER freeze_legacy_social_writes BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION private.reject_legacy_social_writes()',
      v_table
    );
  END LOOP;
END;
$$;

REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.posts,
  public.post_media,
  public.post_likes,
  public.post_comments,
  public.follows,
  public.friend_requests,
  public.friendships,
  public.saved_posts,
  public.status_updates,
  public.status_items,
  public.status_views,
  public.status_mutes
FROM authenticated;

REVOKE ALL ON FUNCTION private.archive_legacy_social_table(text, regclass)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.verify_legacy_social_archive()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.reject_legacy_social_writes()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION private.verify_legacy_social_archive() TO service_role;
