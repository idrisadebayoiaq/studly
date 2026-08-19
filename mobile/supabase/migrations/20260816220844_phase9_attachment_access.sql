-- Recipients need asset metadata before they can request the authorized signed URL.
CREATE POLICY academic_announcement_media_read
ON public.media_assets FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.academic_announcement_attachments aaa
    WHERE aaa.media_asset_id = media_assets.id
      AND private.can_read_academic_announcement(aaa.announcement_id)
  )
);
