# Phase 6 Exit Record — Timetable and OCR

Date: 2026-08-16

## Delivered

- `timetable_ocr_jobs` with owner-only queue/read RLS; clients cannot update job state.
- Authenticated Edge Function `process-timetable-ocr` (JWT verified) that:
  - binds jobs to `auth.uid()`
  - reads private academic images from Supabase Storage
  - writes draft extraction only (`review_ready` / `failed`)
- Mandatory review RPC `review_timetable_ocr_job` before activation.
- Transactional `confirm_timetable` RPC:
  - rejects scan confirmation unless the OCR job is `reviewed`
  - stores timezone and `source_job_id`
  - replaces the active timetable atomically
- Scan UI with image quality/MIME checks, private upload, confidence warnings,
  editable review, timezone field, and reminder scheduling after confirmation.
- Schedule views: Today / Week / Calendar entry points.
- Deterministic parser tests: `node scripts/test-timetable-ocr-parser.js` (pass).
- Live migrations:
  - `20260816203838_phase6_timetable_ocr`
  - `20260816204347_phase6_ocr_job_grants`
  - `20260816204802_phase6_timetable_performance`

## Security verification

- Clients: SELECT/INSERT only on `timetable_ocr_jobs` (no UPDATE/DELETE).
- Direct scan timetable insert blocked by RLS (`source_method = 'scan'` requires
  confirmation path with `source_job_id`).
- Unauthenticated / unreviewed `confirm_timetable('scan', …)` is rejected.
- Expo Doctor: 21/21 checks passed.

## Production console requirement

Set Edge Function secret `GOOGLE_CLOUD_VISION_API_KEY` before live OCR scans.
Without it the function returns 503 and leaves the job failed/unprocessed.

## Exit decision

OCR never activates a timetable without explicit review and confirmation.
Deterministic parser checks pass. Phase 6 is complete.
