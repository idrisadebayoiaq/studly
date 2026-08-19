import * as ImagePicker from 'expo-image-picker';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { uploadMedia, deleteMedia, getMediaUrl, createUpload, validateMedia } from '@/services/storage';
import type { MediaAsset, MediaPurpose } from '@/services/storage';

export { uploadMedia, deleteMedia, getMediaUrl, createUpload, validateMedia };
export type { MediaAsset, MediaPurpose };

export async function pickImage(
  aspect: [number, number] = [1, 1],
  opts?: { allowsEditing?: boolean }
) {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo library permission is required.');
  }

  const allowsEditing = opts?.allowsEditing ?? true;

  return withAppLockSuppressed(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing,
      ...(allowsEditing ? { aspect } : {}),
      quality: 0.85,
    });

    if (result.canceled || !result.assets[0]) {
      return null;
    }

    return result.assets[0];
  });
}

export async function pickVideo() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo library permission is required.');
  }
  return withAppLockSuppressed(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return null;
    return result.assets[0];
  });
}

/** @deprecated Prefer uploadMedia({ purpose: 'profile' | 'banner' | 'community' }) */
export async function uploadImage(
  bucket: 'avatars' | 'banners' | 'community-media',
  userId: string,
  uri: string,
  _fileName: string
) {
  const purpose: MediaPurpose =
    bucket === 'avatars' ? 'profile' : bucket === 'banners' ? 'banner' : 'community';
  const asset = await uploadMedia({ uri, userId, purpose, mediaType: 'image' });
  return asset.secure_url!;
}

export async function uploadPostMedia(userId: string, uri: string, mediaType: 'image' | 'video' = 'image') {
  const asset = await uploadMedia({ uri, userId, purpose: 'post', mediaType });
  return { url: asset.secure_url!, type: mediaType as 'image' | 'video', asset };
}

export async function uploadChatMedia(
  userId: string,
  uri: string,
  conversationId: string,
  mediaType: 'image' | 'video' = 'image'
) {
  const asset = await uploadMedia({
    uri,
    userId,
    purpose: 'chat',
    mediaType,
    conversationId,
  });
  return { url: asset.secure_url!, type: mediaType, asset };
}

export async function uploadStatusMedia(
  userId: string,
  uri: string,
  mediaType: 'image' | 'video' = 'image'
) {
  const asset = await uploadMedia({
    uri,
    userId,
    purpose: 'status',
    mediaType,
  });
  return { url: asset.secure_url!, type: mediaType, asset };
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}
