-- Phase 15: report queue, content report RPC, media review RPC, grants.

CREATE OR REPLACE FUNCTION public.queue_report_for_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  INSERT INTO public.moderation_queue (
    report_id, content_type, content_id, reporter_id, reason
  )
  VALUES (
    NEW.id,
    CASE
      WHEN NEW.reported_media_asset_id IS NOT NULL THEN 'media'
      WHEN NEW.reported_academic_discussion_id IS NOT NULL THEN 'discussion'
      WHEN NEW.reported_comment_id IS NOT NULL THEN 'comment'
      WHEN NEW.reported_message_id IS NOT NULL THEN 'message'
      WHEN NEW.reported_post_id IS NOT NULL THEN 'post'
      WHEN NEW.reported_user_id IS NOT NULL THEN 'profile'
      ELSE 'post'
    END,
    COALESCE(
      NEW.reported_media_asset_id,
      NEW.reported_academic_discussion_id,
      NEW.reported_comment_id,
      NEW.reported_post_id,
      NEW.reported_message_id,
      NEW.reported_user_id
    ),
    NEW.reporter_id,
    NEW.reason
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.submit_content_report(
  p_reason text,
  p_details text DEFAULT NULL,
  p_post_id uuid DEFAULT NULL,
  p_message_id uuid DEFAULT NULL,
  p_comment_id uuid DEFAULT NULL,
  p_user_id uuid DEFAULT NULL,
  p_discussion_id uuid DEFAULT NULL,
  p_media_asset_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_id uuid;
  v_reason text := trim(COALESCE(p_reason, ''));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF char_length(v_reason) < 3 OR char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'Report reason is required';
  END IF;
  IF num_nonnulls(
    p_post_id, p_message_id, p_comment_id, p_user_id, p_discussion_id, p_media_asset_id
  ) <> 1 THEN
    RAISE EXCEPTION 'Report exactly one target';
  END IF;
  IF p_user_id IS NOT NULL AND p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot report yourself';
  END IF;

  INSERT INTO public.reports (
    reporter_id,
    reason,
    details,
    reported_post_id,
    reported_message_id,
    reported_comment_id,
    reported_user_id,
    reported_academic_discussion_id,
    reported_media_asset_id
  )
  VALUES (
    auth.uid(),
    v_reason,
    NULLIF(trim(COALESCE(p_details, '')), ''),
    p_post_id,
    p_message_id,
    p_comment_id,
    p_user_id,
    p_discussion_id,
    p_media_asset_id
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_content_report(
  p_reason text,
  p_details text DEFAULT NULL,
  p_post_id uuid DEFAULT NULL,
  p_message_id uuid DEFAULT NULL,
  p_comment_id uuid DEFAULT NULL,
  p_user_id uuid DEFAULT NULL,
  p_discussion_id uuid DEFAULT NULL,
  p_media_asset_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.submit_content_report(
    p_reason, p_details, p_post_id, p_message_id, p_comment_id,
    p_user_id, p_discussion_id, p_media_asset_id
  );
$$;

CREATE OR REPLACE FUNCTION private.review_media_asset(
  p_media_asset_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS public.media_assets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_asset public.media_assets;
  v_action text := lower(trim(p_action));
  v_status text;
  v_event text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_studly_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_action NOT IN ('approve', 'reject', 'quarantine', 'release') THEN
    RAISE EXCEPTION 'Invalid review action';
  END IF;

  SELECT * INTO v_asset FROM public.media_assets WHERE id = p_media_asset_id;
  IF v_asset.id IS NULL THEN
    RAISE EXCEPTION 'Media asset not found';
  END IF;

  v_status := CASE v_action
    WHEN 'approve' THEN 'approved'
    WHEN 'release' THEN 'approved'
    WHEN 'reject' THEN 'rejected'
    ELSE 'quarantined'
  END;
  v_event := CASE v_action
    WHEN 'approve' THEN 'approved'
    WHEN 'release' THEN 'released'
    WHEN 'reject' THEN 'rejected'
    ELSE 'quarantined'
  END;

  PERFORM set_config('studly.allow_media_moderation', '1', true);

  UPDATE public.media_assets
  SET
    moderation_status = v_status,
    status = CASE
      WHEN v_status IN ('rejected', 'quarantined') THEN 'flagged'
      ELSE status
    END,
    secure_url = CASE
      WHEN v_status IN ('rejected', 'quarantined', 'flagged') THEN NULL
      ELSE secure_url
    END,
    updated_at = now()
  WHERE id = p_media_asset_id
  RETURNING * INTO v_asset;

  INSERT INTO public.media_moderation_events (
    media_asset_id, actor_id, event_type, reason, metadata
  )
  VALUES (
    v_asset.id,
    auth.uid(),
    v_event,
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    jsonb_build_object('action', v_action)
  );

  INSERT INTO public.audit_logs (admin_id, action, target_type, target_id, metadata)
  VALUES (
    auth.uid(),
    'media_' || v_event,
    'media_asset',
    v_asset.id,
    jsonb_build_object('moderation_status', v_status)
  );

  UPDATE public.moderation_queue
  SET
    status = CASE WHEN v_action IN ('approve', 'release') THEN 'resolved' ELSE 'resolved' END,
    resolution_notes = COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), v_action),
    resolved_at = now()
  WHERE content_type = 'media'
    AND content_id = p_media_asset_id
    AND status = 'pending';

  RETURN v_asset;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_media_asset(
  p_media_asset_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS public.media_assets
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.review_media_asset(p_media_asset_id, p_action, p_reason);
$$;

REVOKE ALL ON FUNCTION private.media_moderation_allowed() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.dangerous_upload_extension(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.dangerous_upload_mime(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.upload_size_limit(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.shared_mime_allowed(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.storage_object_is_deliverable(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.storage_object_is_deliverable(text, text) TO authenticated;
REVOKE ALL ON FUNCTION private.can_deliver_media_asset(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.validate_media_asset(uuid, text, text, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.submit_content_report(text, text, uuid, uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.review_media_asset(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_media_asset(uuid, text, text, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_deliver_media_asset(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_content_report(text, text, uuid, uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_media_asset(uuid, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.validate_media_asset(uuid, text, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_media_asset(uuid, text, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_deliver_media_asset(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_content_report(text, text, uuid, uuid, uuid, uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_media_asset(uuid, text, text) TO authenticated;
