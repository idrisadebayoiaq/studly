-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814000218  Name: vault_security_question_pattern

ALTER TABLE public.security_settings
  ADD COLUMN IF NOT EXISTS security_question text,
  ADD COLUMN IF NOT EXISTS security_answer_hash text;

