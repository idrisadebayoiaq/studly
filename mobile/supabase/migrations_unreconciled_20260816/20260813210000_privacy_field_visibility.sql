-- Per-field profile visibility toggles (Phase 4.7)
ALTER TABLE public.privacy_settings
  ADD COLUMN IF NOT EXISTS show_bio boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_school boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_followers boolean NOT NULL DEFAULT true;
