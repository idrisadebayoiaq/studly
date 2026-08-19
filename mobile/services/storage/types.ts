export type StorageProvider = 'supabase' | 'cloudinary';

export type MediaType = 'image' | 'video' | 'document' | 'audio' | 'other';

export type MediaPurpose =
  | 'profile'
  | 'banner'
  | 'post'
  | 'chat'
  | 'status'
  | 'community'
  | 'academic'
  | 'private'
  | 'document'
  | 'other';

export type MediaStatus =
  | 'pending'
  | 'uploaded'
  | 'attached'
  | 'approved'
  | 'rejected'
  | 'flagged'
  | 'orphan'
  | 'deleted';

export type MediaAsset = {
  id: string;
  user_id: string;
  provider: StorageProvider;
  media_type: MediaType;
  purpose: MediaPurpose;
  storage_path: string | null;
  bucket: string | null;
  cloudinary_public_id: string | null;
  secure_url: string | null;
  thumbnail_url: string | null;
  mime_type: string | null;
  format: string | null;
  file_size: number | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  original_filename: string | null;
  status: MediaStatus;
  moderation_status: 'pending' | 'approved' | 'rejected' | 'flagged' | 'quarantined';
  conversation_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type UploadInput = {
  uri: string;
  userId: string;
  purpose: MediaPurpose;
  mediaType?: MediaType;
  mimeType?: string;
  fileName?: string;
  fileSize?: number;
  conversationId?: string;
  onProgress?: (ratio: number) => void;
};

export type CloudinarySignature = {
  cloud_name: string;
  api_key: string;
  timestamp: number;
  signature: string;
  folder: string;
  public_id: string;
  resource_type: 'image' | 'video';
  upload_url: string;
};

export type ValidationResult = {
  ok: boolean;
  error?: string;
  mediaType: MediaType;
  mimeType: string;
  maxBytes: number;
};
