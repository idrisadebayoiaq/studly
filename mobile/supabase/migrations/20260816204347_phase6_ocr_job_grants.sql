-- OCR job state transitions are server-controlled. Clients may queue and read only.
REVOKE ALL ON public.timetable_ocr_jobs FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON public.timetable_ocr_jobs FROM authenticated;
GRANT SELECT, INSERT ON public.timetable_ocr_jobs TO authenticated;
