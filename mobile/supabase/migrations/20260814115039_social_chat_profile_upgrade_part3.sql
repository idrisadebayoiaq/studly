-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814115039  Name: social_chat_profile_upgrade_part3

CREATE TABLE IF NOT EXISTS public.message_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delivered_at timestamptz,
  read_at timestamptz,
  UNIQUE (message_id, user_id)
);
CREATE TABLE IF NOT EXISTS public.message_user_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);
CREATE TABLE IF NOT EXISTS public.message_stars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);
ALTER TABLE public.conversation_members
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_muted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS draft_text text;
CREATE TABLE IF NOT EXISTS public.conversation_typing (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_typing boolean NOT NULL DEFAULT false,
  is_recording boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE TABLE IF NOT EXISTS public.status_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  audience text NOT NULL DEFAULT 'contacts' CHECK (audience IN ('all', 'contacts', 'close_friends', 'custom')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
CREATE TABLE IF NOT EXISTS public.status_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status_update_id uuid NOT NULL REFERENCES public.status_updates(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('image', 'video', 'text')),
  media_url text,
  text_content text,
  background_color text,
  duration_ms integer DEFAULT 5000,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.status_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status_item_id uuid NOT NULL REFERENCES public.status_items(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (status_item_id, viewer_id)
);
CREATE TABLE IF NOT EXISTS public.status_mutes (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  muted_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, muted_user_id)
);
CREATE INDEX IF NOT EXISTS idx_status_updates_user ON public.status_updates(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_status_updates_expires ON public.status_updates(expires_at);
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS reposts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS likes_on_reposts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS chat_receipts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS status_enabled boolean NOT NULL DEFAULT true;
