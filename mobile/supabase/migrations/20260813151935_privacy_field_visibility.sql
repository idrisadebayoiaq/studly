-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813151935  Name: privacy_field_visibility

ALTER TABLE public.privacy_settings ADD COLUMN IF NOT EXISTS show_bio boolean NOT NULL DEFAULT true; ALTER TABLE public.privacy_settings ADD COLUMN IF NOT EXISTS show_school boolean NOT NULL DEFAULT true; ALTER TABLE public.privacy_settings ADD COLUMN IF NOT EXISTS show_followers boolean NOT NULL DEFAULT true;
