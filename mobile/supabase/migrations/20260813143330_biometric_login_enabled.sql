-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813143330  Name: biometric_login_enabled

ALTER TABLE security_settings
  ADD COLUMN IF NOT EXISTS biometric_login_enabled boolean NOT NULL DEFAULT false;
