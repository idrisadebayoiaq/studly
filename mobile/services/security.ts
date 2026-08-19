import { supabase } from '@/lib/supabase';
import { CURRENT_KDF, parseKdfParams, type KdfParams } from '@/lib/vault-crypto';
import type { Json } from '@/types/database';
import type { SecuritySettings, UnlockMethod, PrivateTriggerType } from '@/types/private';

type SecurityRpc = Record<string, unknown>;
type VaultSettingsFn =
  | 'get_my_security_settings'
  | 'setup_vault_credentials'
  | 'update_vault_credentials'
  | 'set_vault_security_question'
  | 'reset_vault_credentials_with_answer'
  | 'update_security_preferences';

function mapSettings(raw: SecurityRpc): SecuritySettings {
  return {
    user_id: String(raw.user_id),
    vault_enabled: Boolean(raw.vault_enabled),
    unlock_method: (raw.unlock_method as UnlockMethod) ?? 'pin',
    private_trigger_type: (raw.private_trigger_type as PrivateTriggerType) ?? 'long_press',
    private_trigger_config: (raw.private_trigger_config as Record<string, unknown>) ?? {},
    auto_lock_seconds: Number(raw.auto_lock_seconds ?? 120),
    biometric_enabled: Boolean(raw.biometric_enabled),
    app_lock_enabled: Boolean(raw.app_lock_enabled),
    biometric_login_enabled: Boolean(raw.biometric_login_enabled),
    pin_hash: null,
    pattern_hash: null,
    security_question: (raw.security_question as string | null) ?? null,
    security_answer_hash: null,
    pin_salt: (raw.pin_salt as string | null) ?? null,
    pattern_salt: (raw.pattern_salt as string | null) ?? null,
    security_answer_salt: (raw.security_answer_salt as string | null) ?? null,
    has_pin: Boolean(raw.has_pin),
    has_pattern: Boolean(raw.has_pattern),
    has_security_question: Boolean(raw.has_security_question),
    failed_attempts: Number(raw.failed_attempts ?? 0),
    lockout_until: (raw.lockout_until as string | null) ?? null,
    kdf_params: parseKdfParams(raw.kdf_params),
    created_at: String(raw.created_at ?? new Date().toISOString()),
    updated_at: String(raw.updated_at ?? new Date().toISOString()),
  };
}

async function rpcSettings(fn: VaultSettingsFn, args: Record<string, unknown> = {}) {
  const { data, error } = await supabase.rpc(fn, args as never);
  if (error) throw error;
  return mapSettings((data ?? {}) as SecurityRpc);
}

export async function fetchSecuritySettings(_userId?: string) {
  return rpcSettings('get_my_security_settings');
}

export async function setupVaultCredentials(
  _userId: string,
  opts: {
    method: 'pin' | 'pattern';
    credentialHash: string;
    securityQuestion: string;
    securityAnswerHash: string;
    kdfParams?: KdfParams;
  }
) {
  return rpcSettings('setup_vault_credentials', {
    p_method: opts.method,
    p_credential_hash: opts.credentialHash,
    p_security_question: opts.securityQuestion,
    p_security_answer_hash: opts.securityAnswerHash,
    p_kdf_params: (opts.kdfParams ?? CURRENT_KDF) as Json,
  });
}

export async function updateVaultCredentials(opts: {
  method: 'pin' | 'pattern';
  credentialHash: string;
  kdfParams?: KdfParams;
}) {
  return rpcSettings('update_vault_credentials', {
    p_method: opts.method,
    p_credential_hash: opts.credentialHash,
    p_kdf_params: (opts.kdfParams ?? CURRENT_KDF) as Json,
  });
}

export async function attemptVaultUnlock(method: 'pin' | 'pattern', derivedHash: string) {
  const { data, error } = await supabase.rpc('attempt_vault_unlock', {
    p_method: method,
    p_derived_hash: derivedHash,
  });
  if (error) throw error;
  const raw = (data ?? {}) as SecurityRpc;
  return { ok: raw.ok === true, locked: raw.locked === true, settings: mapSettings(raw) };
}

export async function attemptSecurityAnswer(derivedHash: string) {
  const { data, error } = await supabase.rpc('attempt_security_answer', {
    p_derived_hash: derivedHash,
  });
  if (error) throw error;
  return Boolean((data as { ok?: boolean } | null)?.ok);
}

export async function setVaultSecurityQuestion(question: string, answerHash: string) {
  return rpcSettings('set_vault_security_question', {
    p_question: question,
    p_answer_hash: answerHash,
  });
}

export async function resetVaultCredentialsWithAnswer(opts: {
  answerDerivedHash: string;
  method: 'pin' | 'pattern';
  credentialHash: string;
  kdfParams?: KdfParams;
}) {
  return rpcSettings('reset_vault_credentials_with_answer', {
    p_answer_derived_hash: opts.answerDerivedHash,
    p_method: opts.method,
    p_credential_hash: opts.credentialHash,
    p_kdf_params: (opts.kdfParams ?? CURRENT_KDF) as Json,
  });
}

export type SecurityUpdateInput = {
  unlock_method?: UnlockMethod;
  private_trigger_type?: PrivateTriggerType;
  private_trigger_config?: Record<string, unknown>;
  auto_lock_seconds?: number;
  biometric_enabled?: boolean;
  app_lock_enabled?: boolean;
  biometric_login_enabled?: boolean;
};

export async function saveSecurityPreferences(_userId: string, prefs: SecurityUpdateInput) {
  return rpcSettings('update_security_preferences', {
    p_auto_lock_seconds: prefs.auto_lock_seconds ?? null,
    p_private_trigger_type: prefs.private_trigger_type ?? null,
    p_private_trigger_config: (prefs.private_trigger_config ?? null) as Json | null,
    p_biometric_enabled: prefs.biometric_enabled ?? null,
    p_app_lock_enabled: prefs.app_lock_enabled ?? null,
    p_biometric_login_enabled: prefs.biometric_login_enabled ?? null,
  });
}

/** @deprecated hashes are no longer writable from the client table API */
export async function updateSecuritySettings(_userId: string, updates: SecurityUpdateInput) {
  return saveSecurityPreferences(_userId, updates);
}

export async function isVaultConfigured(_userId?: string) {
  const settings = await fetchSecuritySettings();
  return settings.vault_enabled && (settings.has_pin || settings.has_pattern);
}

export const SECURITY_QUESTIONS = [
  'What city were you born in?',
  'What is your favorite subject?',
  "What was your first school's name?",
  "What is your mother's maiden name?",
  'What is the name of your childhood best friend?',
] as const;
