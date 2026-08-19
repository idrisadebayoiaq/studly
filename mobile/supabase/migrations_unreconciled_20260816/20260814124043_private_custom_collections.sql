-- User-defined nested vaults. Each collection has an independent PIN or
-- pattern-derived encryption key in addition to the main private-area lock.
CREATE TABLE IF NOT EXISTS public.private_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  allowed_type text NOT NULL CHECK (
    allowed_type IN ('image', 'video', 'document', 'mixed')
  ),
  unlock_method text NOT NULL CHECK (unlock_method IN ('pin', 'pattern')),
  credential_hash text NOT NULL,
  key_salt text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  lockout_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.private_items
  ADD COLUMN IF NOT EXISTS collection_id uuid
  REFERENCES public.private_collections(id) ON DELETE CASCADE;

ALTER TABLE public.private_items
  ADD COLUMN IF NOT EXISTS media_asset_id uuid
  REFERENCES public.media_assets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_private_collections_user
  ON public.private_collections(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_private_items_collection
  ON public.private_items(collection_id, updated_at DESC)
  WHERE collection_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_private_items_media_asset
  ON public.private_items(media_asset_id)
  WHERE media_asset_id IS NOT NULL;

ALTER TABLE public.private_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS private_collections_all ON public.private_collections;
CREATE POLICY private_collections_all ON public.private_collections
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- A nested item must belong to one of the caller's own collections.
DROP POLICY IF EXISTS private_items_all ON public.private_items;
CREATE POLICY private_items_all ON public.private_items
  FOR ALL
  TO authenticated
  USING (
    auth.uid() = user_id
    AND (
      collection_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.private_collections c
        WHERE c.id = private_items.collection_id
          AND c.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND (
      collection_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.private_collections c
        WHERE c.id = private_items.collection_id
          AND c.user_id = auth.uid()
      )
    )
  );

REVOKE ALL ON public.private_collections FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.private_collections TO authenticated;
