-- Phase 6: OCR jobs remain drafts until explicit user review and confirmation.

CREATE TABLE public.timetable_ocr_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'review_ready', 'reviewed', 'failed', 'confirmed', 'cancelled')),
  provider text,
  raw_text text,
  extracted_entries jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(extracted_entries) = 'array'),
  overall_confidence numeric(5,4)
    CHECK (overall_confidence IS NULL OR overall_confidence BETWEEN 0 AND 1),
  error_code text,
  error_message text,
  reviewed_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);

CREATE INDEX timetable_ocr_jobs_user_created_idx
ON public.timetable_ocr_jobs (user_id, created_at DESC);

ALTER TABLE public.timetable_ocr_jobs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.timetable_ocr_jobs TO authenticated;

CREATE POLICY timetable_ocr_jobs_own_read
ON public.timetable_ocr_jobs FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY timetable_ocr_jobs_own_queue
ON public.timetable_ocr_jobs FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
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
      AND ma.user_id = auth.uid()
      AND ma.provider = 'supabase'
      AND ma.media_type = 'image'
      AND ma.purpose = 'academic'
      AND ma.status <> 'deleted'
  )
);

CREATE TRIGGER timetable_ocr_jobs_updated_at
BEFORE UPDATE ON public.timetable_ocr_jobs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.timetables
  ADD COLUMN timezone text NOT NULL DEFAULT 'UTC',
  ADD COLUMN source_job_id uuid,
  ADD CONSTRAINT timetables_source_job_owner_fkey
    FOREIGN KEY (source_job_id, user_id)
    REFERENCES public.timetable_ocr_jobs(id, user_id)
    ON DELETE SET NULL (source_job_id),
  ADD CONSTRAINT timetables_scan_source_check CHECK (
    (source_method = 'scan' AND source_job_id IS NOT NULL)
    OR (source_method IS DISTINCT FROM 'scan' AND source_job_id IS NULL)
  );

ALTER TABLE public.timetable_entries
  ADD COLUMN source_job_id uuid REFERENCES public.timetable_ocr_jobs(id) ON DELETE SET NULL,
  ADD COLUMN source_confidence numeric(5,4)
    CHECK (source_confidence IS NULL OR source_confidence BETWEEN 0 AND 1);

DROP POLICY "timetables_own" ON public.timetables;

CREATE POLICY timetables_own_read
ON public.timetables FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY timetables_own_manual_insert
ON public.timetables FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND source_method IN ('manual', 'import')
  AND source_job_id IS NULL
);

CREATE POLICY timetables_own_update
ON public.timetables FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND (
    (source_method = 'scan' AND source_job_id IS NOT NULL)
    OR (source_method IS DISTINCT FROM 'scan' AND source_job_id IS NULL)
  )
);

CREATE POLICY timetables_own_delete
ON public.timetables FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION private.review_timetable_ocr_job(
  p_job_id uuid,
  p_entries jsonb
)
RETURNS public.timetable_ocr_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.timetable_ocr_jobs;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF jsonb_typeof(p_entries) <> 'array'
    OR jsonb_array_length(p_entries) = 0
    OR jsonb_array_length(p_entries) > 200 THEN
    RAISE EXCEPTION 'Reviewed entries must contain between 1 and 200 classes';
  END IF;

  SELECT * INTO target
  FROM public.timetable_ocr_jobs
  WHERE id = p_job_id
    AND user_id = caller
  FOR UPDATE;

  IF target.id IS NULL THEN
    RAISE EXCEPTION 'OCR job not found';
  END IF;
  IF target.status NOT IN ('review_ready', 'reviewed') THEN
    RAISE EXCEPTION 'OCR job is not ready for review';
  END IF;

  UPDATE public.timetable_ocr_jobs
  SET
    extracted_entries = p_entries,
    status = 'reviewed',
    reviewed_at = now(),
    error_code = NULL,
    error_message = NULL
  WHERE id = p_job_id
  RETURNING * INTO target;

  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_timetable_ocr_job(
  p_job_id uuid,
  p_entries jsonb
)
RETURNS public.timetable_ocr_jobs
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.review_timetable_ocr_job(p_job_id, p_entries);
$$;

CREATE OR REPLACE FUNCTION private.confirm_timetable(
  p_source_method text,
  p_semester_start date,
  p_semester_end date,
  p_timezone text,
  p_entries jsonb,
  p_ocr_job_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  timetable_id uuid;
  item jsonb;
  day_number integer;
  start_value time;
  end_value time;
  confidence numeric;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_source_method NOT IN ('scan', 'manual', 'import') THEN
    RAISE EXCEPTION 'Invalid timetable source';
  END IF;
  IF p_semester_end <= p_semester_start THEN
    RAISE EXCEPTION 'Semester end must be after its start';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
    RAISE EXCEPTION 'Invalid timezone';
  END IF;
  IF jsonb_typeof(p_entries) <> 'array'
    OR jsonb_array_length(p_entries) = 0
    OR jsonb_array_length(p_entries) > 200 THEN
    RAISE EXCEPTION 'Timetable must contain between 1 and 200 classes';
  END IF;

  IF p_source_method = 'scan' THEN
    IF p_ocr_job_id IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.timetable_ocr_jobs
      WHERE id = p_ocr_job_id
        AND user_id = caller
        AND status = 'reviewed'
        AND reviewed_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'OCR timetable must be reviewed before confirmation';
    END IF;
  ELSIF p_ocr_job_id IS NOT NULL THEN
    RAISE EXCEPTION 'OCR job is valid only for scanned timetables';
  END IF;

  UPDATE public.timetables
  SET is_active = false
  WHERE user_id = caller
    AND is_active = true;

  INSERT INTO public.timetables (
    user_id,
    semester_start,
    semester_end,
    is_active,
    source_method,
    timezone,
    source_job_id
  )
  VALUES (
    caller,
    p_semester_start,
    p_semester_end,
    true,
    p_source_method,
    p_timezone,
    p_ocr_job_id
  )
  RETURNING id INTO timetable_id;

  FOR item IN SELECT value FROM jsonb_array_elements(p_entries)
  LOOP
    day_number := (item->>'day_of_week')::integer;
    start_value := (item->>'start_time')::time;
    end_value := (item->>'end_time')::time;
    confidence := NULLIF(item->>'confidence', '')::numeric;

    IF day_number NOT BETWEEN 0 AND 6
      OR end_value <= start_value
      OR char_length(trim(COALESCE(item->>'subject', ''))) NOT BETWEEN 1 AND 200
      OR (confidence IS NOT NULL AND confidence NOT BETWEEN 0 AND 1) THEN
      RAISE EXCEPTION 'A timetable entry is invalid';
    END IF;

    INSERT INTO public.timetable_entries (
      timetable_id,
      user_id,
      day_of_week,
      start_time,
      end_time,
      subject,
      course_code,
      room,
      lecturer,
      recurrence_rule,
      recurrence_end,
      reminder_minutes,
      source_job_id,
      source_confidence
    )
    VALUES (
      timetable_id,
      caller,
      day_number,
      start_value,
      end_value,
      trim(item->>'subject'),
      NULLIF(trim(item->>'course_code'), ''),
      NULLIF(trim(item->>'room'), ''),
      NULLIF(trim(item->>'lecturer'), ''),
      COALESCE(NULLIF(item->>'recurrence_rule', ''), 'weekly'),
      p_semester_end,
      LEAST(1440, GREATEST(0, COALESCE((item->>'reminder_minutes')::integer, 10))),
      p_ocr_job_id,
      confidence
    );
  END LOOP;

  IF p_ocr_job_id IS NOT NULL THEN
    UPDATE public.timetable_ocr_jobs
    SET
      extracted_entries = p_entries,
      status = 'confirmed',
      confirmed_at = now()
    WHERE id = p_ocr_job_id
      AND user_id = caller;
  END IF;

  RETURN timetable_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_timetable(
  p_source_method text,
  p_semester_start date,
  p_semester_end date,
  p_timezone text,
  p_entries jsonb,
  p_ocr_job_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.confirm_timetable(
    p_source_method,
    p_semester_start,
    p_semester_end,
    p_timezone,
    p_entries,
    p_ocr_job_id
  );
$$;

REVOKE ALL ON FUNCTION private.review_timetable_ocr_job(uuid, jsonb)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.confirm_timetable(text, date, date, text, jsonb, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.review_timetable_ocr_job(uuid, jsonb)
TO authenticated;
GRANT EXECUTE ON FUNCTION private.confirm_timetable(text, date, date, text, jsonb, uuid)
TO authenticated;

REVOKE ALL ON FUNCTION public.review_timetable_ocr_job(uuid, jsonb)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.confirm_timetable(text, date, date, text, jsonb, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_timetable_ocr_job(uuid, jsonb)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_timetable(text, date, date, text, jsonb, uuid)
TO authenticated;
