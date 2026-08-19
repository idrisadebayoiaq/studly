import type { MediaPurpose, MediaType, StorageProvider } from './types';

/** Configurable routing — change here, not in screens. */
const PURPOSE_PROVIDER: Record<MediaPurpose, StorageProvider> = {
  profile: 'cloudinary',
  banner: 'cloudinary',
  post: 'cloudinary',
  chat: 'cloudinary',
  status: 'cloudinary',
  community: 'cloudinary',
  academic: 'supabase',
  private: 'supabase',
  document: 'supabase',
  other: 'cloudinary',
};

const SUPABASE_BUCKET: Partial<Record<MediaPurpose, string>> = {
  academic: 'private-files',
  private: 'private-files',
  document: 'private-files',
};

export function resolveProvider(purpose: MediaPurpose, mediaType: MediaType = 'image'): StorageProvider {
  if (mediaType === 'document' || mediaType === 'other') {
    if (purpose === 'private' || purpose === 'academic' || purpose === 'document') return 'supabase';
  }
  return PURPOSE_PROVIDER[purpose];
}

export function resolveSupabaseBucket(purpose: MediaPurpose): string {
  return SUPABASE_BUCKET[purpose] ?? 'private-files';
}
