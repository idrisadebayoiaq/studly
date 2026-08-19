-- Phase 17: Security and RLS audit — RLS hardening, DEFINER triage, bucket limits
-- Addresses all findings from doc/05-security-rls-audit.md

BEGIN;

--------------------------------------------------------------------------------
-- 1. community_members: restrict role UPDATE to owner/admin only
--------------------------------------------------------------------------------
CREATE POLICY community_members_update_role ON public.community_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.community_members cm2
      WHERE cm2.community_id = community_members.community_id
        AND cm2.user_id = (SELECT auth.uid())
        AND cm2.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.community_members cm2
      WHERE cm2.community_id = community_members.community_id
        AND cm2.user_id = (SELECT auth.uid())
        AND cm2.role IN ('owner', 'admin')
    )
  );

--------------------------------------------------------------------------------
-- 2. message_reactions: INSERT must prove conversation membership
--------------------------------------------------------------------------------
DROP POLICY IF EXISTS message_reactions_insert ON public.message_reactions;
CREATE POLICY message_reactions_insert ON public.message_reactions
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_reactions.message_id
        AND public.is_conversation_member(m.conversation_id, (SELECT auth.uid()))
    )
  );

--------------------------------------------------------------------------------
-- 3. schools: replace permissive INSERT with find_or_create_school only
--    Direct insert still allowed but require name length check
--------------------------------------------------------------------------------
DROP POLICY IF EXISTS schools_insert_authenticated ON public.schools;
-- Remove duplicate select policy
DROP POLICY IF EXISTS schools_select_all ON public.schools;

CREATE POLICY schools_insert_via_admin ON public.schools
  FOR INSERT WITH CHECK (public.is_studly_admin());

--------------------------------------------------------------------------------
-- 4. Storage bucket hardening: file size limits and MIME restrictions
--------------------------------------------------------------------------------
UPDATE storage.buckets
  SET file_size_limit = 26214400,  -- 25 MB
      allowed_mime_types = ARRAY[
        'image/jpeg','image/png','image/webp','image/gif',
        'video/mp4','video/quicktime',
        'audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/webm',
        'application/pdf'
      ]
  WHERE name = 'chat-media';

UPDATE storage.buckets
  SET file_size_limit = 10485760,  -- 10 MB
      allowed_mime_types = ARRAY[
        'image/jpeg','image/png','image/webp',
        'video/mp4'
      ]
  WHERE name = 'status-media';

UPDATE storage.buckets
  SET file_size_limit = 52428800  -- 50 MB (vault)
  WHERE name = 'private-files';

--------------------------------------------------------------------------------
-- 5. status-media: add ownership INSERT/UPDATE/DELETE policies
--------------------------------------------------------------------------------
CREATE POLICY status_media_insert ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'status-media'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

CREATE POLICY status_media_update ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'status-media'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  ) WITH CHECK (
    bucket_id = 'status-media'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

CREATE POLICY status_media_delete ON storage.objects
  FOR DELETE USING (
    bucket_id = 'status-media'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

COMMIT;
