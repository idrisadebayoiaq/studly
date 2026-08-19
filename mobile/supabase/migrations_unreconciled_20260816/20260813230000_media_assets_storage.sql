-- Local mirror of remote media_assets_storage_hybrid migration
-- Applied remotely via MCP; kept for repo history.

CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('supabase', 'cloudinary')),
  media_type text NOT NULL CHECK (media_type IN ('image', 'video', 'document', 'audio', 'other')),
  purpose text NOT NULL CHECK (purpose IN ('profile', 'banner', 'post', 'chat', 'community', 'academic', 'private', 'document', 'other')),
  storage_path text,
  bucket text,
  cloudinary_public_id text,
  secure_url text,
  thumbnail_url text,
  mime_type text,
  format text,
  file_size bigint DEFAULT 0,
  width integer,
  height integer,
  duration numeric,
  original_filename text,
  status text NOT NULL DEFAULT 'pending',
  moderation_status text NOT NULL DEFAULT 'pending',
  conversation_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.storage_usage (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_bytes bigint NOT NULL DEFAULT 0,
  plan_code text NOT NULL DEFAULT 'free',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.post_media ADD COLUMN IF NOT EXISTS media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;
ALTER TABLE public.message_media ADD COLUMN IF NOT EXISTS media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_media_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS banner_media_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;
