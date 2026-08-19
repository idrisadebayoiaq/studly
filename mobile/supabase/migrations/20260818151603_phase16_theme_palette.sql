-- Phase 16: persist selected semantic theme palette per user.

ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS theme_palette text NOT NULL DEFAULT 'academicBlue'
  CHECK (theme_palette IN (
    'academicBlue',
    'indigoStudy',
    'emeraldGrowth',
    'amberEnergy',
    'roseCalm'
  ));
