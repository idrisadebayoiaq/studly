-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813134731  Name: scheduled_pushes_unique

ALTER TABLE public.scheduled_pushes ADD CONSTRAINT scheduled_pushes_reference_unique UNIQUE (reference_type, reference_id);
