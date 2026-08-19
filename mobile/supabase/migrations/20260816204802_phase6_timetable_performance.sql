CREATE INDEX IF NOT EXISTS timetable_ocr_jobs_media_asset_idx
ON public.timetable_ocr_jobs (media_asset_id);
CREATE INDEX IF NOT EXISTS timetable_entries_source_job_idx
ON public.timetable_entries (source_job_id);
CREATE INDEX IF NOT EXISTS timetable_entries_timetable_idx
ON public.timetable_entries (timetable_id);
CREATE INDEX IF NOT EXISTS timetable_entries_user_idx
ON public.timetable_entries (user_id);
CREATE INDEX IF NOT EXISTS timetable_entries_course_idx
ON public.timetable_entries (course_id);
CREATE INDEX IF NOT EXISTS timetables_source_job_owner_idx
ON public.timetables (source_job_id, user_id);
CREATE INDEX IF NOT EXISTS timetables_user_idx
ON public.timetables (user_id);

DROP POLICY timetable_ocr_jobs_own_read ON public.timetable_ocr_jobs;
CREATE POLICY timetable_ocr_jobs_own_read
ON public.timetable_ocr_jobs FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY timetable_ocr_jobs_own_queue ON public.timetable_ocr_jobs;
CREATE POLICY timetable_ocr_jobs_own_queue
ON public.timetable_ocr_jobs FOR INSERT TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND status = 'queued'
  AND provider IS NULL
  AND raw_text IS NULL
  AND extracted_entries = '[]'::jsonb
  AND overall_confidence IS NULL
  AND error_code IS NULL
  AND error_message IS NULL
  AND reviewed_at IS NULL
  AND confirmed_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    WHERE ma.id = media_asset_id
      AND ma.user_id = (SELECT auth.uid())
      AND ma.provider = 'supabase'
      AND ma.media_type = 'image'
      AND ma.purpose = 'academic'
      AND ma.status <> 'deleted'
  )
);

DROP POLICY timetables_own_read ON public.timetables;
CREATE POLICY timetables_own_read
ON public.timetables FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

DROP POLICY timetables_own_manual_insert ON public.timetables;
CREATE POLICY timetables_own_manual_insert
ON public.timetables FOR INSERT TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = user_id
  AND source_method IN ('manual', 'import')
  AND source_job_id IS NULL
);

DROP POLICY timetables_own_update ON public.timetables;
CREATE POLICY timetables_own_update
ON public.timetables FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK (
  (SELECT auth.uid()) = user_id
  AND (
    (source_method = 'scan' AND source_job_id IS NOT NULL)
    OR (source_method IS DISTINCT FROM 'scan' AND source_job_id IS NULL)
  )
);

DROP POLICY timetables_own_delete ON public.timetables;
CREATE POLICY timetables_own_delete
ON public.timetables FOR DELETE TO authenticated
USING ((SELECT auth.uid()) = user_id);

DROP POLICY timetable_entries_own ON public.timetable_entries;
CREATE POLICY timetable_entries_own
ON public.timetable_entries FOR ALL TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY timetable_exceptions_own ON public.timetable_exceptions;
CREATE POLICY timetable_exceptions_own
ON public.timetable_exceptions FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.timetable_entries e
    WHERE e.id = entry_id
      AND e.user_id = (SELECT auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.timetable_entries e
    WHERE e.id = entry_id
      AND e.user_id = (SELECT auth.uid())
  )
);
