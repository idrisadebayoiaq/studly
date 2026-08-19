import { supabase } from '@/lib/supabase';
import type { MediaAsset, UploadInput } from './types';
import { resolveSupabaseBucket } from './storageRouter';
import { guessMime } from './mediaValidation';

export async function uploadToSupabaseStorage(
  input: UploadInput & { mediaType: NonNullable<UploadInput['mediaType']>; mimeType: string }
) {
  const bucket = resolveSupabaseBucket(input.purpose);
  const ext = input.fileName?.split('.').pop() || input.uri.split('.').pop()?.split('?')[0] || 'bin';
  const path = `${input.userId}/${input.purpose}-${Date.now()}.${ext}`;

  input.onProgress?.(0.2);
  const response = await fetch(input.uri);
  const arrayBuffer = await response.arrayBuffer();
  input.onProgress?.(0.5);

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, arrayBuffer, {
    contentType: input.mimeType || guessMime(input.uri),
    upsert: false,
  });
  if (uploadError) throw uploadError;

  input.onProgress?.(0.8);

  let secureUrl: string | null = null;
  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
  // private buckets: use signed URL for access; store path as source of truth
  if (bucket === 'private-files') {
    const { data: signed, error: signError } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, 60 * 60);
    if (signError) throw signError;
    secureUrl = signed.signedUrl;
  } else {
    secureUrl = pub.publicUrl;
  }

  const { data: asset, error } = await supabase
    .from('media_assets')
    .insert({
      user_id: input.userId,
      provider: 'supabase',
      media_type: input.mediaType,
      purpose: input.purpose,
      storage_path: path,
      bucket,
      secure_url: secureUrl,
      mime_type: input.mimeType,
      file_size: input.fileSize ?? arrayBuffer.byteLength,
      original_filename: input.fileName ?? null,
      status: 'uploaded',
      moderation_status: 'pending',
    })
    .select()
    .single();

  if (error) {
    await supabase.storage.from(bucket).remove([path]);
    throw error;
  }

  const { data: validated, error: validateError } = await supabase.rpc('validate_media_asset', {
    p_media_asset_id: asset.id,
    p_purpose: input.purpose,
    p_mime_type: input.mimeType,
    p_file_size: input.fileSize ?? arrayBuffer.byteLength,
  });
  if (validateError) throw validateError;
  if (validated?.moderation_status === 'quarantined') {
    throw new Error('Upload blocked by server validation');
  }

  input.onProgress?.(1);
  return (validated ?? asset) as MediaAsset;
}

export async function deleteSupabaseAsset(asset: MediaAsset) {
  if (asset.bucket && asset.storage_path) {
    const { error } = await supabase.storage.from(asset.bucket).remove([asset.storage_path]);
    if (error) throw error;
  }
  await supabase
    .from('media_assets')
    .update({ status: 'deleted', updated_at: new Date().toISOString() })
    .eq('id', asset.id);
}

export async function getSignedSupabaseUrl(asset: MediaAsset, expiresIn = 3600) {
  if (!asset.bucket || !asset.storage_path) throw new Error('Missing storage path');
  const { data: allowed, error: deliverError } = await supabase.rpc('can_deliver_media_asset', {
    p_media_asset_id: asset.id,
  });
  if (deliverError) throw deliverError;
  if (!allowed) throw new Error('This file is not available.');
  const { data, error } = await supabase.storage
    .from(asset.bucket)
    .createSignedUrl(asset.storage_path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}
