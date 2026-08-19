import { supabase } from '@/lib/supabase';
import type { MediaAsset, MediaPurpose, UploadInput } from './types';
import { resolveProvider } from './storageRouter';
import { validateMedia } from './mediaValidation';
import { uploadToCloudinary, destroyCloudinaryAsset } from './cloudinaryStorage';
import { uploadToSupabaseStorage, deleteSupabaseAsset, getSignedSupabaseUrl } from './supabaseStorage';
import { getMediaUrl } from './transformations';

export type { MediaAsset, MediaPurpose, MediaType, StorageProvider, UploadInput } from './types';
export { validateMedia, MEDIA_LIMITS } from './mediaValidation';
export { resolveProvider, resolveSupabaseBucket } from './storageRouter';
export { getMediaUrl, cloudinaryDeliveryUrl } from './transformations';
export { getSignedSupabaseUrl } from './supabaseStorage';

export async function validateMediaFile(input: UploadInput) {
  return validateMedia({
    uri: input.uri,
    purpose: input.purpose,
    mimeType: input.mimeType,
    fileSize: input.fileSize,
    mediaType: input.mediaType,
  });
}

export async function uploadMedia(input: UploadInput): Promise<MediaAsset> {
  const validation = await validateMediaFile(input);
  if (!validation.ok) throw new Error(validation.error ?? 'Invalid file');

  const provider = resolveProvider(input.purpose, validation.mediaType);
  const payload = {
    ...input,
    mediaType: validation.mediaType,
    mimeType: validation.mimeType,
  };

  if (provider === 'cloudinary') {
    if (!['image', 'video', 'audio'].includes(validation.mediaType)) {
      throw new Error('Cloudinary uploads support image/video/audio only');
    }
    return uploadToCloudinary(payload);
  }

  if (input.fileSize && input.fileSize > 0) {
    const { error } = await supabase.rpc('assert_storage_quota', { p_additional: input.fileSize });
    if (error) throw new Error(error.message || 'Storage quota exceeded');
  }

  return uploadToSupabaseStorage(payload);
}

export async function deleteMedia(asset: MediaAsset): Promise<void> {
  if (asset.provider === 'cloudinary') {
    await destroyCloudinaryAsset({ mediaAssetId: asset.id });
    return;
  }
  await deleteSupabaseAsset(asset);
}

/** Permanently removes the storage object and its media_assets metadata row. */
export async function purgeMediaAsset(mediaAssetId: string): Promise<void> {
  await destroyCloudinaryAsset({ mediaAssetId });
  const { error } = await supabase.from('media_assets').delete().eq('id', mediaAssetId);
  if (error) throw error;
}

/** Best-effort permanent cleanup for profile media created before asset IDs existed. */
export async function purgeMediaUrl(url: string): Promise<void> {
  const { data: tracked } = await supabase
    .from('media_assets')
    .select('id, created_at, updated_at')
    .eq('secure_url', url)
    .maybeSingle();
  if (tracked?.id) {
    await purgeMediaAsset(tracked.id);
    return;
  }

  if (url.includes('res.cloudinary.com')) {
    // Legacy untracked Cloudinary URLs cannot be destroyed from the client anymore.
    // Tracked rows are handled above; orphan cleanup belongs to media-cleanup.
    throw new Error('Untracked Cloudinary media must be cleaned by media-cleanup');
  }

  const marker = '/storage/v1/object/public/';
  const markerIndex = url.indexOf(marker);
  if (markerIndex >= 0) {
    const [bucket, ...path] = url.slice(markerIndex + marker.length).split('/');
    if (bucket && path.length) {
      const { error } = await supabase.storage
        .from(bucket)
        .remove([decodeURIComponent(path.join('/'))]);
      if (error) throw error;
      return;
    }
  }
  throw new Error('Could not identify old profile media storage location');
}

export async function createUpload(purpose: MediaPurpose) {
  let cancelled = false;
  let progress = 0;
  const listeners = new Set<(n: number) => void>();

  return {
    purpose,
    get progress() {
      return progress;
    },
    get cancelled() {
      return cancelled;
    },
    onProgress(cb: (n: number) => void) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    cancel() {
      cancelled = true;
    },
    async run(input: Omit<UploadInput, 'purpose' | 'onProgress'>) {
      if (cancelled) throw new Error('Upload cancelled');
      return uploadMedia({
        ...input,
        purpose,
        onProgress: (n) => {
          if (cancelled) return;
          progress = n;
          listeners.forEach((l) => l(n));
        },
      });
    },
  };
}
