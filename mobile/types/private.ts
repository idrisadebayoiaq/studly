export type PrivateItemType = 'note' | 'journal' | 'document' | 'media' | 'goal' | 'personal_info';
export type PrivateCollectionType = 'image' | 'video' | 'document' | 'mixed';
export type PrivateCollectionUnlockMethod = 'pin' | 'pattern';

export type UnlockMethod = 'pin' | 'pattern' | 'biometric';

export type PrivateTriggerType = 'long_press' | 'hotspot' | 'gesture';

export type SecuritySettings = {
  user_id: string;
  vault_enabled: boolean;
  unlock_method: UnlockMethod;
  private_trigger_type: PrivateTriggerType;
  private_trigger_config: Record<string, unknown>;
  auto_lock_seconds: number;
  biometric_enabled: boolean;
  app_lock_enabled: boolean;
  biometric_login_enabled: boolean;
  pin_hash: string | null;
  pattern_hash: string | null;
  security_question: string | null;
  security_answer_hash: string | null;
  pin_salt: string | null;
  pattern_salt: string | null;
  security_answer_salt: string | null;
  has_pin: boolean;
  has_pattern: boolean;
  has_security_question: boolean;
  failed_attempts: number;
  lockout_until: string | null;
  kdf_params: {
    alg: 'scrypt';
    version: 1 | 2;
    N: number;
    r: number;
    p: number;
    dkLen: number;
  };
  created_at: string;
  updated_at: string;
};

export type PrivateItem = {
  id: string;
  user_id: string;
  type: PrivateItemType;
  title: string;
  encrypted_title?: string | null;
  encrypted_content: string | null;
  encrypted_metadata: string | null;
  storage_path: string | null;
  mime_type: string | null;
  collection_id?: string | null;
  media_asset_id?: string | null;
  byte_size?: number | null;
  chunk_count?: number | null;
  created_at: string;
  updated_at: string;
};

export type PrivateCollection = {
  id: string;
  user_id: string;
  name: string;
  encrypted_name?: string | null;
  allowed_type: PrivateCollectionType;
  unlock_method: PrivateCollectionUnlockMethod;
  credential_hash?: string;
  credential_salt?: string | null;
  key_salt: string;
  kdf_params?: {
    alg: 'scrypt';
    version: 1 | 2;
    N: number;
    r: number;
    p: number;
    dkLen: number;
  };
  failed_attempts: number;
  lockout_until: string | null;
  created_at: string;
  updated_at: string;
};

export type DecryptedPrivateItem = PrivateItem & {
  content?: string;
  metadata?: Record<string, unknown>;
};

export type PersonalInfoFields = {
  full_name?: string;
  date_of_birth?: string;
  address?: string;
  phone?: string;
  email?: string;
  id_number?: string;
  notes?: string;
};
