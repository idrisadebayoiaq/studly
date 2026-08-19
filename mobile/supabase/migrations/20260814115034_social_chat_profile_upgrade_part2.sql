-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814115034  Name: social_chat_profile_upgrade_part2

CREATE TABLE IF NOT EXISTS public.post_reposts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_post_reposts_user ON public.post_reposts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_reposts_post ON public.post_reposts(post_id);
CREATE TABLE IF NOT EXISTS public.feed_repost_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  repost_id uuid NOT NULL REFERENCES public.post_reposts(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  reposter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_feed_repost_events_created ON public.feed_repost_events(created_at DESC);
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_for_everyone boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS forward_from_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delivery_status text NOT NULL DEFAULT 'sent';
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_delivery_status_check;
ALTER TABLE public.messages ADD CONSTRAINT messages_delivery_status_check CHECK (delivery_status IN ('pending', 'sent', 'delivered', 'read'));
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_message_type_check;
ALTER TABLE public.messages ADD CONSTRAINT messages_message_type_check CHECK (message_type IN ('text', 'image', 'video', 'file', 'audio', 'system'));
ALTER TABLE public.message_media DROP CONSTRAINT IF EXISTS message_media_media_type_check;
ALTER TABLE public.message_media ADD CONSTRAINT message_media_media_type_check CHECK (media_type IN ('image', 'video', 'file', 'audio'));
ALTER TABLE public.message_media ADD COLUMN IF NOT EXISTS duration_ms integer, ADD COLUMN IF NOT EXISTS file_size bigint;
