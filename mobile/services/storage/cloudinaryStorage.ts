import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '@/lib/supabase';
import type { CloudinarySignature, MediaAsset, MediaPurpose, MediaType, UploadInput } from './types';
import { getMediaUrl } from './transformations';

export async function requestCloudinarySignature(input: {
  purpose: MediaPurpose;
  mediaType: MediaType;
  fileSize?: number;
  conversationId?: string;
}): Promise<CloudinarySignature> {
  const { data, error } = await supabase.functions.invoke('cloudinary-signature', {
    body: {
      purpose: input.purpose,
      media_type: input.mediaType === 'video' || input.mediaType === 'audio' ? 'video' : 'image',
      file_size: input.fileSize ?? 0,
      conversation_id: input.conversationId ?? null,
    },
  });
  if (error) {
    // Prefer server JSON body when Edge Function returns non-2xx
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = await ctx.json();
        if (body?.error) throw new Error(String(body.error));
      } catch (inner) {
        if (inner instanceof Error && inner.message !== error.message) throw inner;
      }
    }
    throw new Error(error.message || 'Could not authorize upload');
  }
  if (data?.error) throw new Error(String(data.error));
  return data as CloudinarySignature;
}

export async function uploadToCloudinary(input: UploadInput & { mediaType: MediaType; mimeType: string }) {
  const sig = await requestCloudinarySignature({
    purpose: input.purpose,
    mediaType: input.mediaType,
    fileSize: input.fileSize,
    conversationId: input.conversationId,
  });

  input.onProgress?.(0.1);

  // Expo/RN fetch rejects legacy FormData { uri, type, name } parts ("Unsupported FormDataPart").
  // Native multipart upload via expo-file-system is the reliable path for local files.
  const uploadResult = await FileSystem.uploadAsync(sig.upload_url, input.uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: 'file',
    mimeType: input.mimeType,
    parameters: {
      api_key: sig.api_key,
      timestamp: String(sig.timestamp),
      signature: sig.signature,
      folder: sig.folder,
      public_id: sig.public_id,
    },
  });

  input.onProgress?.(0.35);

  let json: any;
  try {
    json = JSON.parse(uploadResult.body);
  } catch {
    throw new Error('Cloudinary returned an invalid response');
  }
  if (uploadResult.status < 200 || uploadResult.status >= 300) {
    throw new Error(json?.error?.message || `Cloudinary upload failed (${uploadResult.status})`);
  }

  input.onProgress?.(0.85);

  const publicId: string = json.public_id;
  const secureUrl: string = json.secure_url;
  const bytes: number = json.bytes ?? input.fileSize ?? 0;
  const usedSupabaseFallback = Boolean(json.bucket && json.storage_path);

  const { data: asset, error } = await supabase
    .from('media_assets')
    .insert({
      user_id: input.userId,
      provider: usedSupabaseFallback ? 'supabase' : 'cloudinary',
      media_type: input.mediaType,
      purpose: input.purpose,
      cloudinary_public_id: usedSupabaseFallback ? null : publicId,
      bucket: usedSupabaseFallback ? json.bucket : null,
      storage_path: usedSupabaseFallback ? json.storage_path : null,
      secure_url: secureUrl,
      thumbnail_url: getMediaUrl(
        { secure_url: secureUrl, provider: 'cloudinary', cloudinary_public_id: publicId },
        'thumb'
      ),
      mime_type: input.mimeType,
      format: json.format ?? null,
      file_size: bytes,
      width: json.width ?? null,
      height: json.height ?? null,
      duration: json.duration ?? null,
      original_filename: input.fileName ?? null,
      status: 'uploaded',
      moderation_status: 'pending',
      conversation_id: input.conversationId ?? null,
    })
    .select()
    .single();

  if (error) {
    // Upload succeeded but DB failed → mark orphan via best-effort destroy later
    try {
      if (usedSupabaseFallback && json.bucket && json.storage_path) {
        await supabase.storage.from(json.bucket).remove([json.storage_path]);
      } else {
        // Orphan Cloudinary objects without a media_assets row are cleaned by media-cleanup.
        // Client destroy now requires an owned media_asset_id.
      }
    } catch {
      // leave orphan on Cloudinary for cleanup job
    }
    throw error;
  }

  const { data: validated, error: validateError } = await supabase.rpc('validate_media_asset', {
    p_media_asset_id: asset.id,
    p_purpose: input.purpose,
    p_mime_type: input.mimeType,
    p_file_size: bytes,
  });
  if (validateError) throw validateError;
  if (validated?.moderation_status === 'quarantined' || validated?.moderation_status === 'rejected') {
    throw new Error('Upload blocked by server validation');
  }

  input.onProgress?.(1);
  return (validated ?? asset) as MediaAsset;
}

export async function destroyCloudinaryAsset(opts: {
  mediaAssetId: string;
}) {
  const { data, error } = await supabase.functions.invoke('cloudinary-destroy', {
    body: {
      media_asset_id: opts.mediaAssetId,
    },
  });
  if (error) throw new Error(error.message || 'Delete failed');
  if (data?.error) throw new Error(String(data.error));
  return data;
}
