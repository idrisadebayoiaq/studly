-- Phase 14 follow-up: pin helper search_path.

CREATE OR REPLACE FUNCTION private.vault_lockout_until(p_failed_attempts integer)
RETURNS timestamptz
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public, private
AS $$
  SELECT CASE
    WHEN p_failed_attempts < 5 THEN NULL
    ELSE now() + make_interval(secs := LEAST(60 * (2 ^ GREATEST(p_failed_attempts - 5, 0)), 900))
  END;
$$;

CREATE OR REPLACE FUNCTION private.security_settings_public_json(p_row public.security_settings)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public, private
AS $$
  SELECT jsonb_build_object(
    'user_id', p_row.user_id,
    'vault_enabled', p_row.vault_enabled,
    'unlock_method', p_row.unlock_method,
    'private_trigger_type', p_row.private_trigger_type,
    'private_trigger_config', p_row.private_trigger_config,
    'auto_lock_seconds', p_row.auto_lock_seconds,
    'biometric_enabled', p_row.biometric_enabled,
    'app_lock_enabled', p_row.app_lock_enabled,
    'biometric_login_enabled', p_row.biometric_login_enabled,
    'security_question', p_row.security_question,
    'has_pin', p_row.pin_hash IS NOT NULL,
    'has_pattern', p_row.pattern_hash IS NOT NULL,
    'has_security_question', p_row.security_question IS NOT NULL AND p_row.security_answer_hash IS NOT NULL,
    'pin_salt', NULLIF(split_part(COALESCE(p_row.pin_hash, ''), ':', 1), ''),
    'pattern_salt', NULLIF(split_part(COALESCE(p_row.pattern_hash, ''), ':', 1), ''),
    'security_answer_salt', NULLIF(split_part(COALESCE(p_row.security_answer_hash, ''), ':', 1), ''),
    'failed_attempts', p_row.failed_attempts,
    'lockout_until', p_row.lockout_until,
    'kdf_params', p_row.kdf_params,
    'created_at', p_row.created_at,
    'updated_at', p_row.updated_at
  );
$$;
