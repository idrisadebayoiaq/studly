-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813130639  Name: storage_buckets

-- Storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('banners', 'banners', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('community-media', 'community-media', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Avatar policies
CREATE POLICY "Avatar images are publicly accessible" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload own avatar" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own avatar" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Banner policies
CREATE POLICY "Banner images are publicly accessible" ON storage.objects
  FOR SELECT USING (bucket_id = 'banners');

CREATE POLICY "Users can upload own banner" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'banners' AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update own banner" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'banners' AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own banner" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'banners' AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Community media policies
CREATE POLICY "Community media publicly accessible" ON storage.objects
  FOR SELECT USING (bucket_id = 'community-media');

CREATE POLICY "Users can upload community media" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'community-media');

CREATE POLICY "Users can update community media" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'community-media');

CREATE POLICY "Users can delete community media" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'community-media');
