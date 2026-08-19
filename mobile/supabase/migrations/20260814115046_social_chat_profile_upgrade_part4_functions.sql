-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814115046  Name: social_chat_profile_upgrade_part4_functions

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
    RETURN jsonb_build_object('show_bio', true, 'show_school', true, 'show_department', true, 'show_level', true, 'show_location', true, 'show_website', true, 'show_joined', true);
  END IF;
  IF settings IS NULL OR settings.profile_visibility = 'public' THEN
    RETURN jsonb_build_object('show_bio', COALESCE(settings.show_bio, true), 'show_school', COALESCE(settings.show_school, true), 'show_department', true, 'show_level', true, 'show_location', true, 'show_website', true, 'show_joined', true);
  END IF;
  IF settings.profile_visibility = 'friends' AND NOT is_friend THEN
    RETURN jsonb_build_object('show_bio', false, 'show_school', false, 'show_department', false, 'show_level', false, 'show_location', false, 'show_website', false, 'show_joined', false);
  END IF;
  IF settings.profile_visibility = 'followers' AND NOT is_follower AND NOT is_friend THEN
    RETURN jsonb_build_object('show_bio', false, 'show_school', false, 'show_department', false, 'show_level', false, 'show_location', false, 'show_website', false, 'show_joined', false);
  END IF;
  RETURN jsonb_build_object('show_bio', COALESCE(settings.show_bio, true), 'show_school', COALESCE(settings.show_school, true), 'show_department', true, 'show_level', true, 'show_location', true, 'show_website', true, 'show_joined', true);
END;
$$;
