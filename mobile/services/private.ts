import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '@/lib/supabase';
import {
  CURRENT_KDF,
  createStoredHash,
  decryptText,
  deriveKeyFromSecretAsync,
  deriveVerifierHash,
  encryptBytes,
  encryptText,
  decryptBytes,
  generateVaultSalt,
  parseKdf,
} from '@/lib/encryption';
import {
  getCollectionSessionKey,
  getSessionKey,
  lockCollection,
  privateCachePath,
  setCollectionSessionKey,
} from '@/lib/private-vault';
import { VAULT_CHUNK_SIZE, VAULT_MAX_FILE_BYTES } from '@/lib/vault-crypto';
import type { Json, TablesUpdate } from '@/types/database';
import type {
  DecryptedPrivateItem,
  PrivateCollection,
  PrivateCollectionType,
  PrivateCollectionUnlockMethod,
  PrivateItem,
  PrivateItemType,
} from '@/types/private';

const COLLECTION_SELECT =
  'id, user_id, name, encrypted_name, allowed_type, unlock_method, key_salt, credential_salt, kdf_params, failed_attempts, lockout_until, created_at, updated_at';

const ITEM_SELECT =
  'id, user_id, type, title, encrypted_title, encrypted_content, encrypted_metadata, storage_path, mime_type, collection_id, media_asset_id, byte_size, chunk_count, created_at, updated_at';

function requireKey(): Uint8Array {
  const key = getSessionKey();
  if (!key) throw new Error('Vault is locked');
  return key;
}

function decryptTitle(item: PrivateItem, key: Uint8Array): string {
  if (item.encrypted_title) {
    try {
      return decryptText(item.encrypted_title, key);
    } catch {
      return item.title || 'Private item';
    }
  }
  return item.title || 'Untitled';
}

function decryptItem(item: PrivateItem, key: Uint8Array): DecryptedPrivateItem {
  const result: DecryptedPrivateItem = { ...item, title: decryptTitle(item, key) };
  if (item.encrypted_content) {
    try {
      result.content = decryptText(item.encrypted_content, key);
    } catch {
      result.content = '';
    }
  }
  if (item.encrypted_metadata) {
    try {
      result.metadata = JSON.parse(decryptText(item.encrypted_metadata, key));
    } catch {
      result.metadata = {};
    }
  }
  return result;
}

function decryptCollectionName(collection: PrivateCollection, key: Uint8Array): PrivateCollection {
  if (!collection.encrypted_name) return collection;
  try {
    return { ...collection, name: decryptText(collection.encrypted_name, key) };
  } catch {
    return { ...collection, name: 'Private save' };
  }
}

async function attachPrivateMediaAsset(input: {
  userId: string;
  path: string;
  mimeType: string;
  fileName: string;
  fileSize: number;
  mediaType: 'image' | 'video' | 'document' | 'other';
}) {
  const { data: mediaRow, error } = await supabase
    .from('media_assets')
    .insert({
      user_id: input.userId,
      provider: 'supabase',
      media_type: input.mediaType,
      purpose: 'private',
      storage_path: input.path,
      bucket: 'private-files',
      mime_type: 'application/octet-stream',
      file_size: input.fileSize,
      original_filename: input.fileName,
      status: 'uploaded',
      moderation_status: 'pending',
    })
    .select('id')
    .single();
  if (error) throw error;

  const { data: validated, error: validateError } = await supabase.rpc('validate_media_asset', {
    p_media_asset_id: mediaRow.id,
    p_purpose: 'private',
    p_mime_type: 'application/octet-stream',
    p_file_size: input.fileSize,
  });
  if (validateError) {
    await supabase.from('media_assets').delete().eq('id', mediaRow.id);
    throw validateError;
  }
  if (validated?.moderation_status === 'quarantined') {
    await supabase.storage.from('private-files').remove([input.path]);
    throw new Error('Upload blocked by server validation');
  }
  return mediaRow.id as string;
}

export async function fetchPrivateItems(userId: string, type?: PrivateItemType) {
  let query = supabase
    .from('private_items')
    .select(ITEM_SELECT)
    .eq('user_id', userId)
    .is('collection_id', null)
    .order('updated_at', { ascending: false });
  if (type) query = query.eq('type', type);
  const { data, error } = await query;
  if (error) throw error;
  const key = getSessionKey();
  if (!key) return (data ?? []) as PrivateItem[];
  return (data as PrivateItem[]).map((item) => decryptItem(item, key));
}

export async function fetchPrivateItem(id: string) {
  const { data, error } = await supabase.from('private_items').select(ITEM_SELECT).eq('id', id).single();
  if (error) throw error;
  const key = requireKey();
  return decryptItem(data as PrivateItem, key);
}

async function insertEncryptedItem(input: {
  userId: string;
  type: PrivateItemType;
  title: string;
  content?: string;
  metadata?: Record<string, unknown>;
}) {
  const key = requireKey();
  const { data, error } = await supabase
    .from('private_items')
    .insert({
      user_id: input.userId,
      type: input.type,
      title: '',
      encrypted_title: encryptText(input.title, key),
      encrypted_content: input.content !== undefined ? encryptText(input.content, key) : null,
      encrypted_metadata: input.metadata ? encryptText(JSON.stringify(input.metadata), key) : null,
    })
    .select()
    .single();
  if (error) throw error;
  return decryptItem(data as PrivateItem, key);
}

export async function createPrivateNote(userId: string, title: string, content: string) {
  return insertEncryptedItem({ userId, type: 'note', title, content });
}

export async function createPrivateJournal(userId: string, title: string, content: string) {
  return insertEncryptedItem({
    userId,
    type: 'journal',
    title,
    content,
    metadata: { date: new Date().toISOString().slice(0, 10) },
  });
}

export async function createPrivateGoal(
  userId: string,
  title: string,
  metadata: { target?: string; deadline?: string; notes?: string }
) {
  return insertEncryptedItem({ userId, type: 'goal', title, metadata });
}

export async function savePersonalInfo(userId: string, title: string, fields: Record<string, string>) {
  return insertEncryptedItem({ userId, type: 'personal_info', title, metadata: fields });
}

export async function updatePrivateItem(
  id: string,
  updates: { title?: string; content?: string; metadata?: Record<string, unknown> }
) {
  const key = requireKey();
  const payload: TablesUpdate<'private_items'> = { updated_at: new Date().toISOString() };
  if (updates.title !== undefined) {
    payload.title = '';
    payload.encrypted_title = encryptText(updates.title, key);
  }
  if (updates.content !== undefined) payload.encrypted_content = encryptText(updates.content, key);
  if (updates.metadata !== undefined) payload.encrypted_metadata = encryptText(JSON.stringify(updates.metadata), key);

  const { data, error } = await supabase.from('private_items').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return decryptItem(data as PrivateItem, key);
}

export async function deletePrivateItem(id: string) {
  const { data: item } = await supabase
    .from('private_items')
    .select('storage_path, media_asset_id')
    .eq('id', id)
    .maybeSingle();
  if (item?.storage_path) {
    await supabase.storage.from('private-files').remove([item.storage_path]);
  }
  const { error } = await supabase.from('private_items').delete().eq('id', id);
  if (error) throw error;
  if (item?.media_asset_id) {
    await supabase.from('media_assets').delete().eq('id', item.media_asset_id);
  }
}

export async function uploadPrivateFile(
  userId: string,
  uri: string,
  fileName: string,
  mimeType: string,
  type: 'document' | 'media'
) {
  const key = requireKey();
  const info = await FileSystem.getInfoAsync(uri);
  const declaredSize = info.exists && 'size' in info ? Number(info.size ?? 0) : 0;
  if (declaredSize > VAULT_MAX_FILE_BYTES) {
    throw new Error('File is too large for private storage');
  }

  const response = await fetch(uri);
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.byteLength > VAULT_MAX_FILE_BYTES) {
    throw new Error('File is too large for private storage');
  }
  const encrypted = await encryptBytes(buffer, key);
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${userId}/private/${Date.now()}-${safeName}.enc`;

  const { error: uploadError } = await supabase.storage.from('private-files').upload(path, encrypted, {
    contentType: 'application/octet-stream',
    upsert: false,
  });
  if (uploadError) throw uploadError;

  try {
    const mediaAssetId = await attachPrivateMediaAsset({
      userId,
      path,
      mimeType,
      fileName,
      fileSize: buffer.byteLength,
      mediaType: type === 'document' ? 'document' : 'other',
    });

    const { data, error } = await supabase
      .from('private_items')
      .insert({
        user_id: userId,
        type,
        title: '',
        encrypted_title: encryptText(fileName, key),
        storage_path: path,
        mime_type: mimeType,
        media_asset_id: mediaAssetId,
        byte_size: buffer.byteLength,
        chunk_count: Math.max(1, Math.ceil(buffer.byteLength / VAULT_CHUNK_SIZE)),
        encrypted_metadata: encryptText(JSON.stringify({ media_asset_id: mediaAssetId, original_filename: fileName }), key),
      })
      .select()
      .single();
    if (error) throw error;
    return decryptItem(data as PrivateItem, key);
  } catch (error) {
    await supabase.storage.from('private-files').remove([path]);
    throw error;
  }
}

export async function downloadPrivateFile(item: PrivateItem): Promise<string> {
  const key = item.collection_id ? getCollectionSessionKey(item.collection_id) : requireKey();
  if (!key) throw new Error('Unlock this private save first');
  if (!item.storage_path) throw new Error('No file attached');
  const { data, error } = await supabase.storage.from('private-files').download(item.storage_path);
  if (error) throw error;
  const encrypted = new Uint8Array(await data.arrayBuffer());
  const decrypted = decryptBytes(encrypted, key);
  const ext = (item.mime_type?.split('/')[1] || item.storage_path.split('.').pop() || 'bin').replace(/[^a-z0-9]/gi, '');
  const dir = `${FileSystem.cacheDirectory}private-vault/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const localPath = privateCachePath(`${item.id}.${ext || 'bin'}`);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let offset = 0; offset < decrypted.length; offset += chunkSize) {
    let binary = '';
    const slice = decrypted.subarray(offset, Math.min(offset + chunkSize, decrypted.length));
    for (let i = 0; i < slice.length; i++) binary += String.fromCharCode(slice[i]!);
    parts.push(binary);
  }
  await FileSystem.writeAsStringAsync(localPath, btoa(parts.join('')), {
    encoding: FileSystem.EncodingType.Base64,
  });
  return localPath;
}

function requireCollectionKey(collectionId: string) {
  const key = getCollectionSessionKey(collectionId);
  if (!key) throw new Error('This private save is locked');
  return key;
}

export async function fetchPrivateCollections(userId: string) {
  const { data, error } = await supabase
    .from('private_collections')
    .select(COLLECTION_SELECT)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  const key = getSessionKey();
  const rows = (data ?? []) as PrivateCollection[];
  if (!key) return rows;
  return rows.map((collection) => decryptCollectionName(collection, key));
}

export async function createPrivateCollection(input: {
  userId: string;
  name: string;
  allowedType: PrivateCollectionType;
  unlockMethod: PrivateCollectionUnlockMethod;
  credential: string;
  confirm: string;
}) {
  const vaultKey = requireKey();
  const name = input.name.trim();
  if (!name) throw new Error('Enter a name for this private save');
  if (input.credential !== input.confirm) throw new Error('PIN or pattern does not match');
  if (input.unlockMethod === 'pin') {
    if (!/^\d{4,8}$/.test(input.credential)) throw new Error('PIN must be 4 to 8 digits');
  } else if (input.credential.split('-').length < 4) {
    throw new Error('Pattern must connect at least 4 dots');
  }

  const credentialHash = await createStoredHash(input.credential, CURRENT_KDF);
  const keySalt = generateVaultSalt();
  const { data, error } = await supabase.rpc('create_private_collection', {
    p_name: name,
    p_encrypted_name: encryptText(name, vaultKey),
    p_allowed_type: input.allowedType,
    p_unlock_method: input.unlockMethod,
    p_credential_hash: credentialHash,
    p_key_salt: keySalt,
    p_kdf_params: CURRENT_KDF as Json,
  });
  if (error) throw error;
  const collection = decryptCollectionName(data as PrivateCollection, vaultKey);
  const collectionKey = await deriveKeyFromSecretAsync(input.credential, keySalt, CURRENT_KDF);
  setCollectionSessionKey(collection.id, collectionKey);
  return collection;
}

export async function unlockPrivateCollection(collection: PrivateCollection, credential: string) {
  if (collection.lockout_until && new Date(collection.lockout_until).getTime() > Date.now()) {
    const seconds = Math.ceil((new Date(collection.lockout_until).getTime() - Date.now()) / 1000);
    throw new Error(`Too many attempts. Try again in ${seconds}s`);
  }
  const salt = collection.credential_salt;
  if (!salt) throw new Error('This private save cannot be unlocked on this version');
  const params = parseKdf(collection.kdf_params);
  const derivedHash = await deriveVerifierHash(credential, salt, params);
  const { data, error } = await supabase.rpc('attempt_collection_unlock', {
    p_collection_id: collection.id,
    p_derived_hash: derivedHash,
  });
  if (error) throw error;
  const result = data as {
    ok?: boolean;
    locked?: boolean;
    lockout_until?: string | null;
    failed_attempts?: number;
  };
  if (result?.locked || !result?.ok) {
    const until = result?.lockout_until;
    if (until && new Date(until).getTime() > Date.now()) {
      const seconds = Math.ceil((new Date(until).getTime() - Date.now()) / 1000);
      throw new Error(`Too many attempts. Try again in ${seconds}s`);
    }
    throw new Error('Incorrect PIN or pattern');
  }

  const key = await deriveKeyFromSecretAsync(credential, collection.key_salt, params);
  setCollectionSessionKey(collection.id, key);
  return true;
}

export async function fetchCollectionItems(collectionId: string) {
  const key = requireCollectionKey(collectionId);
  const { data, error } = await supabase
    .from('private_items')
    .select(ITEM_SELECT)
    .eq('collection_id', collectionId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as PrivateItem[]).map((item) => decryptItem(item, key));
}

export async function uploadCollectionFile(input: {
  userId: string;
  collectionId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  mediaType: 'image' | 'video' | 'document';
  displayName?: string;
}) {
  const key = requireCollectionKey(input.collectionId);
  const info = await FileSystem.getInfoAsync(input.uri);
  const declaredSize = info.exists && 'size' in info ? Number(info.size ?? 0) : 0;
  if (declaredSize > VAULT_MAX_FILE_BYTES) {
    throw new Error('File is too large for private storage');
  }
  const response = await fetch(input.uri);
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.byteLength > VAULT_MAX_FILE_BYTES) {
    throw new Error('File is too large for private storage');
  }
  const encrypted = await encryptBytes(buffer, key);
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${input.userId}/private/collections/${input.collectionId}/${Date.now()}-${safeName}.enc`;

  const { error: uploadError } = await supabase.storage
    .from('private-files')
    .upload(path, encrypted, { contentType: 'application/octet-stream', upsert: false });
  if (uploadError) throw uploadError;

  let mediaAssetId: string | null = null;
  try {
    mediaAssetId = await attachPrivateMediaAsset({
      userId: input.userId,
      path,
      mimeType: input.mimeType,
      fileName: input.fileName,
      fileSize: buffer.byteLength,
      mediaType: input.mediaType,
    });

    const displayName = input.displayName?.trim() || input.fileName;
    const { data, error } = await supabase
      .from('private_items')
      .insert({
        user_id: input.userId,
        collection_id: input.collectionId,
        media_asset_id: mediaAssetId,
        type: input.mediaType === 'document' ? 'document' : 'media',
        title: '',
        encrypted_title: encryptText(displayName, key),
        storage_path: path,
        mime_type: input.mimeType,
        byte_size: buffer.byteLength,
        chunk_count: Math.max(1, Math.ceil(buffer.byteLength / VAULT_CHUNK_SIZE)),
        encrypted_metadata: encryptText(
          JSON.stringify({
            media_type: input.mediaType,
            original_filename: input.fileName,
          }),
          key
        ),
      })
      .select()
      .single();
    if (error) throw error;
    return decryptItem(data as PrivateItem, key);
  } catch (error) {
    await supabase.storage.from('private-files').remove([path]);
    if (mediaAssetId) await supabase.from('media_assets').delete().eq('id', mediaAssetId);
    throw error;
  }
}

export async function deletePrivateCollection(collectionId: string) {
  const { data: items, error: fetchError } = await supabase
    .from('private_items')
    .select('id, storage_path, media_asset_id')
    .eq('collection_id', collectionId);
  if (fetchError) throw fetchError;

  const paths = (items ?? []).map((item) => item.storage_path).filter(Boolean) as string[];
  if (paths.length) {
    const { error } = await supabase.storage.from('private-files').remove(paths);
    if (error) throw error;
  }
  const { error } = await supabase.rpc('delete_private_collection', { p_collection_id: collectionId });
  if (error) throw error;
  const assetIds = (items ?? []).map((item) => item.media_asset_id).filter(Boolean) as string[];
  if (assetIds.length) await supabase.from('media_assets').delete().in('id', assetIds);
  lockCollection(collectionId);
}
