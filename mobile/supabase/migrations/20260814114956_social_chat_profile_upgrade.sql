-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814114956  Name: social_chat_profile_upgrade

-- Social, Chat, and Profile Upgrade

ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.post_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  viewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id text NOT NULL,
  watch_ms integer NOT NULL DEFAULT 0,
  qualified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, viewer_id, session_id)
);
