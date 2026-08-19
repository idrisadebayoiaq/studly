-- Phase 14: private vault RPCs, lockout, hash isolation, and storage limits.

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

CREATE OR REPLACE FUNCTION private.get_or_create_security_settings()
RETURNS public.security_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_row public.security_settings;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.security_settings (user_id)
  VALUES (v_caller)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_row
  FROM public.security_settings
  WHERE user_id = v_caller;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION private.get_my_security_settings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  RETURN private.security_settings_public_json(private.get_or_create_security_settings());
END;
$$;

CREATE OR REPLACE FUNCTION private.setup_vault_credentials(
  p_method text,
  p_credential_hash text,
  p_security_question text,
  p_security_answer_hash text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
  v_kdf jsonb := COALESCE(
    p_kdf_params,
    jsonb_build_object('alg', 'scrypt', 'version', 2, 'N', 16384, 'r', 8, 'p', 1, 'dkLen', 32)
  );
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_method NOT IN ('pin', 'pattern') THEN
    RAISE EXCEPTION 'Invalid unlock method';
  END IF;
  IF p_credential_hash IS NULL OR position(':' IN p_credential_hash) = 0 THEN
    RAISE EXCEPTION 'Invalid credential hash';
  END IF;
  IF char_length(trim(p_security_question)) < 4 THEN
    RAISE EXCEPTION 'Choose a security question';
  END IF;
  IF p_security_answer_hash IS NULL OR position(':' IN p_security_answer_hash) = 0 THEN
    RAISE EXCEPTION 'Invalid security answer hash';
  END IF;

  v_row := private.get_or_create_security_settings();
  IF v_row.vault_enabled AND (v_row.pin_hash IS NOT NULL OR v_row.pattern_hash IS NOT NULL) THEN
    RAISE EXCEPTION 'Private area is already set up';
  END IF;

  UPDATE public.security_settings
  SET
    vault_enabled = true,
    unlock_method = p_method,
    pin_hash = CASE WHEN p_method = 'pin' THEN p_credential_hash ELSE pin_hash END,
    pattern_hash = CASE WHEN p_method = 'pattern' THEN p_credential_hash ELSE pattern_hash END,
    security_question = trim(p_security_question),
    security_answer_hash = p_security_answer_hash,
    kdf_params = v_kdf,
    failed_attempts = 0,
    lockout_until = NULL,
    updated_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;

  RETURN private.security_settings_public_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION private.update_vault_credentials(
  p_method text,
  p_credential_hash text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_method NOT IN ('pin', 'pattern') THEN
    RAISE EXCEPTION 'Invalid unlock method';
  END IF;
  IF p_credential_hash IS NULL OR position(':' IN p_credential_hash) = 0 THEN
    RAISE EXCEPTION 'Invalid credential hash';
  END IF;

  v_row := private.get_or_create_security_settings();
  IF NOT v_row.vault_enabled THEN
    RAISE EXCEPTION 'Private area is not set up';
  END IF;

  UPDATE public.security_settings
  SET
    unlock_method = p_method,
    pin_hash = CASE WHEN p_method = 'pin' THEN p_credential_hash ELSE pin_hash END,
    pattern_hash = CASE WHEN p_method = 'pattern' THEN p_credential_hash ELSE pattern_hash END,
    kdf_params = COALESCE(p_kdf_params, kdf_params),
    failed_attempts = 0,
    lockout_until = NULL,
    updated_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;

  RETURN private.security_settings_public_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION private.update_security_preferences(
  p_auto_lock_seconds integer DEFAULT NULL,
  p_private_trigger_type text DEFAULT NULL,
  p_private_trigger_config jsonb DEFAULT NULL,
  p_biometric_enabled boolean DEFAULT NULL,
  p_app_lock_enabled boolean DEFAULT NULL,
  p_biometric_login_enabled boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_auto_lock_seconds IS NOT NULL AND p_auto_lock_seconds NOT IN (60, 120, 300, 900) THEN
    RAISE EXCEPTION 'Invalid auto-lock interval';
  END IF;
  IF p_private_trigger_type IS NOT NULL AND p_private_trigger_type NOT IN ('long_press', 'hotspot', 'gesture') THEN
    RAISE EXCEPTION 'Invalid trigger type';
  END IF;

  v_row := private.get_or_create_security_settings();

  UPDATE public.security_settings
  SET
    auto_lock_seconds = COALESCE(p_auto_lock_seconds, auto_lock_seconds),
    private_trigger_type = COALESCE(p_private_trigger_type, private_trigger_type),
    private_trigger_config = COALESCE(p_private_trigger_config, private_trigger_config),
    biometric_enabled = COALESCE(p_biometric_enabled, biometric_enabled),
    app_lock_enabled = COALESCE(p_app_lock_enabled, app_lock_enabled),
    biometric_login_enabled = COALESCE(p_biometric_login_enabled, biometric_login_enabled),
    updated_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;

  RETURN private.security_settings_public_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION private.attempt_vault_unlock(
  p_method text,
  p_derived_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
  v_stored text;
  v_next integer;
  v_lockout timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_method NOT IN ('pin', 'pattern') THEN
    RAISE EXCEPTION 'Invalid unlock method';
  END IF;
  IF p_derived_hash IS NULL OR char_length(p_derived_hash) < 16 OR char_length(p_derived_hash) > 128 THEN
    RAISE EXCEPTION 'Invalid verifier';
  END IF;

  v_row := private.get_or_create_security_settings();
  IF v_row.lockout_until IS NOT NULL AND v_row.lockout_until > now() THEN
    RETURN private.security_settings_public_json(v_row) || jsonb_build_object('ok', false, 'locked', true);
  END IF;

  v_stored := split_part(
    CASE WHEN p_method = 'pin' THEN COALESCE(v_row.pin_hash, '') ELSE COALESCE(v_row.pattern_hash, '') END,
    ':',
    2
  );
  IF v_stored = '' THEN
    RETURN private.security_settings_public_json(v_row) || jsonb_build_object('ok', false);
  END IF;

  IF v_stored = p_derived_hash THEN
    UPDATE public.security_settings
    SET failed_attempts = 0, lockout_until = NULL, updated_at = now()
    WHERE user_id = auth.uid()
    RETURNING * INTO v_row;
    RETURN private.security_settings_public_json(v_row) || jsonb_build_object('ok', true);
  END IF;

  v_next := v_row.failed_attempts + 1;
  v_lockout := private.vault_lockout_until(v_next);
  UPDATE public.security_settings
  SET failed_attempts = v_next, lockout_until = v_lockout, updated_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;

  RETURN private.security_settings_public_json(v_row) || jsonb_build_object('ok', false);
END;
$$;

CREATE OR REPLACE FUNCTION private.attempt_security_answer(p_derived_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
  v_stored text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_derived_hash IS NULL OR char_length(p_derived_hash) < 16 OR char_length(p_derived_hash) > 128 THEN
    RAISE EXCEPTION 'Invalid verifier';
  END IF;

  v_row := private.get_or_create_security_settings();
  v_stored := split_part(COALESCE(v_row.security_answer_hash, ''), ':', 2);
  IF v_stored = '' THEN
    RAISE EXCEPTION 'Security question is not set up';
  END IF;

  RETURN jsonb_build_object('ok', v_stored = p_derived_hash);
END;
$$;

CREATE OR REPLACE FUNCTION private.set_vault_security_question(
  p_question text,
  p_answer_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF char_length(trim(p_question)) < 4 THEN
    RAISE EXCEPTION 'Choose a security question';
  END IF;
  IF p_answer_hash IS NULL OR position(':' IN p_answer_hash) = 0 THEN
    RAISE EXCEPTION 'Invalid security answer hash';
  END IF;

  UPDATE public.security_settings
  SET
    security_question = trim(p_question),
    security_answer_hash = p_answer_hash,
    updated_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;

  IF v_row.user_id IS NULL THEN
    RAISE EXCEPTION 'Security settings not found';
  END IF;
  RETURN private.security_settings_public_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION private.reset_vault_credentials_with_answer(
  p_answer_derived_hash text,
  p_method text,
  p_credential_hash text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.security_settings;
  v_stored text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_method NOT IN ('pin', 'pattern') THEN
    RAISE EXCEPTION 'Invalid unlock method';
  END IF;
  IF p_credential_hash IS NULL OR position(':' IN p_credential_hash) = 0 THEN
    RAISE EXCEPTION 'Invalid credential hash';
  END IF;

  v_row := private.get_or_create_security_settings();
  v_stored := split_part(COALESCE(v_row.security_answer_hash, ''), ':', 2);
  IF v_stored = '' OR v_stored IS DISTINCT FROM p_answer_derived_hash THEN
    RAISE EXCEPTION 'Incorrect security answer';
  END IF;

  UPDATE public.security_settings
  SET
    vault_enabled = true,
    unlock_method = p_method,
    pin_hash = CASE WHEN p_method = 'pin' THEN p_credential_hash ELSE pin_hash END,
    pattern_hash = CASE WHEN p_method = 'pattern' THEN p_credential_hash ELSE pattern_hash END,
    kdf_params = COALESCE(p_kdf_params, kdf_params),
    biometric_enabled = false,
    failed_attempts = 0,
    lockout_until = NULL,
    updated_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;

  RETURN private.security_settings_public_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION private.create_private_collection(
  p_name text,
  p_encrypted_name text,
  p_allowed_type text,
  p_unlock_method text,
  p_credential_hash text,
  p_key_salt text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS public.private_collections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_result public.private_collections;
  v_kdf jsonb := COALESCE(
    p_kdf_params,
    jsonb_build_object('alg', 'scrypt', 'version', 2, 'N', 16384, 'r', 8, 'p', 1, 'dkLen', 32)
  );
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_allowed_type NOT IN ('image', 'video', 'document', 'mixed') THEN
    RAISE EXCEPTION 'Invalid collection type';
  END IF;
  IF p_unlock_method NOT IN ('pin', 'pattern') THEN
    RAISE EXCEPTION 'Invalid unlock method';
  END IF;
  IF p_credential_hash IS NULL OR position(':' IN p_credential_hash) = 0 THEN
    RAISE EXCEPTION 'Invalid credential hash';
  END IF;
  IF p_key_salt IS NULL OR char_length(p_key_salt) < 8 THEN
    RAISE EXCEPTION 'Invalid key salt';
  END IF;

  INSERT INTO public.private_collections (
    user_id,
    name,
    encrypted_name,
    allowed_type,
    unlock_method,
    credential_hash,
    key_salt,
    kdf_params
  )
  VALUES (
    v_caller,
    'Private save',
    p_encrypted_name,
    p_allowed_type,
    p_unlock_method,
    p_credential_hash,
    p_key_salt,
    v_kdf
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.attempt_collection_unlock(
  p_collection_id uuid,
  p_derived_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_row public.private_collections;
  v_stored text;
  v_next integer;
  v_lockout timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_derived_hash IS NULL OR char_length(p_derived_hash) < 16 OR char_length(p_derived_hash) > 128 THEN
    RAISE EXCEPTION 'Invalid verifier';
  END IF;

  SELECT * INTO v_row
  FROM public.private_collections
  WHERE id = p_collection_id AND user_id = auth.uid();

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Private save not found';
  END IF;
  IF v_row.lockout_until IS NOT NULL AND v_row.lockout_until > now() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'locked', true,
      'failed_attempts', v_row.failed_attempts,
      'lockout_until', v_row.lockout_until,
      'key_salt', v_row.key_salt,
      'kdf_params', v_row.kdf_params
    );
  END IF;

  v_stored := split_part(v_row.credential_hash, ':', 2);
  IF v_stored = p_derived_hash THEN
    UPDATE public.private_collections
    SET failed_attempts = 0, lockout_until = NULL, updated_at = now()
    WHERE id = v_row.id;
    RETURN jsonb_build_object(
      'ok', true,
      'failed_attempts', 0,
      'lockout_until', NULL,
      'key_salt', v_row.key_salt,
      'kdf_params', v_row.kdf_params
    );
  END IF;

  v_next := v_row.failed_attempts + 1;
  v_lockout := private.vault_lockout_until(v_next);
  UPDATE public.private_collections
  SET failed_attempts = v_next, lockout_until = v_lockout, updated_at = now()
  WHERE id = v_row.id;

  RETURN jsonb_build_object(
    'ok', false,
    'failed_attempts', v_next,
    'lockout_until', v_lockout,
    'key_salt', v_row.key_salt,
    'kdf_params', v_row.kdf_params
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_private_collection(p_collection_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  DELETE FROM public.private_collections
  WHERE id = p_collection_id AND user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION private.validate_media_asset(
  p_media_asset_id uuid,
  p_purpose text,
  p_mime_type text,
  p_file_size bigint
)
RETURNS public.media_assets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_asset public.media_assets;
  v_status text := 'pending';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT *
  INTO v_asset
  FROM public.media_assets
  WHERE id = p_media_asset_id
    AND user_id = auth.uid();

  IF v_asset.id IS NULL THEN
    RAISE EXCEPTION 'Media asset not found';
  END IF;

  IF p_file_size IS NULL OR p_file_size <= 0 THEN
    RAISE EXCEPTION 'Invalid file size';
  END IF;

  IF p_purpose = 'private' AND p_file_size > 52428800 THEN
    RAISE EXCEPTION 'Private file is too large';
  END IF;

  IF p_purpose IN ('chat', 'community', 'academic', 'document', 'post', 'status') THEN
    IF p_mime_type IS NULL OR char_length(trim(p_mime_type)) = 0 THEN
      v_status := 'quarantined';
    ELSIF p_mime_type IN (
      'application/x-msdownload',
      'application/x-dosexec',
      'application/vnd.microsoft.portable-executable',
      'application/x-sh',
      'application/x-bat'
    ) THEN
      v_status := 'quarantined';
    END IF;
  END IF;

  UPDATE public.media_assets
  SET
    purpose = p_purpose,
    mime_type = p_mime_type,
    file_size = p_file_size,
    moderation_status = v_status,
    status = CASE WHEN v_status = 'quarantined' THEN 'flagged' ELSE 'uploaded' END,
    updated_at = now()
  WHERE id = p_media_asset_id
  RETURNING * INTO v_asset;

  INSERT INTO public.media_moderation_events (
    media_asset_id,
    actor_id,
    event_type,
    reason,
    metadata
  )
  VALUES (
    v_asset.id,
    auth.uid(),
    CASE WHEN v_status = 'quarantined' THEN 'quarantined' ELSE 'submitted' END,
    CASE WHEN v_status = 'quarantined' THEN 'Upload blocked by server validation' ELSE NULL END,
    jsonb_build_object('purpose', p_purpose, 'mime_type', p_mime_type, 'file_size', p_file_size)
  );

  RETURN v_asset;
END;
$$;

-- Public SECURITY INVOKER wrappers.

CREATE OR REPLACE FUNCTION public.get_my_security_settings()
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.get_my_security_settings();
$$;

CREATE OR REPLACE FUNCTION public.setup_vault_credentials(
  p_method text,
  p_credential_hash text,
  p_security_question text,
  p_security_answer_hash text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.setup_vault_credentials(
    p_method, p_credential_hash, p_security_question, p_security_answer_hash, p_kdf_params
  );
$$;

CREATE OR REPLACE FUNCTION public.update_vault_credentials(
  p_method text,
  p_credential_hash text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.update_vault_credentials(p_method, p_credential_hash, p_kdf_params);
$$;

CREATE OR REPLACE FUNCTION public.update_security_preferences(
  p_auto_lock_seconds integer DEFAULT NULL,
  p_private_trigger_type text DEFAULT NULL,
  p_private_trigger_config jsonb DEFAULT NULL,
  p_biometric_enabled boolean DEFAULT NULL,
  p_app_lock_enabled boolean DEFAULT NULL,
  p_biometric_login_enabled boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.update_security_preferences(
    p_auto_lock_seconds,
    p_private_trigger_type,
    p_private_trigger_config,
    p_biometric_enabled,
    p_app_lock_enabled,
    p_biometric_login_enabled
  );
$$;

CREATE OR REPLACE FUNCTION public.attempt_vault_unlock(p_method text, p_derived_hash text)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.attempt_vault_unlock(p_method, p_derived_hash);
$$;

CREATE OR REPLACE FUNCTION public.attempt_security_answer(p_derived_hash text)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.attempt_security_answer(p_derived_hash);
$$;

CREATE OR REPLACE FUNCTION public.set_vault_security_question(p_question text, p_answer_hash text)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.set_vault_security_question(p_question, p_answer_hash);
$$;

CREATE OR REPLACE FUNCTION public.reset_vault_credentials_with_answer(
  p_answer_derived_hash text,
  p_method text,
  p_credential_hash text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.reset_vault_credentials_with_answer(
    p_answer_derived_hash, p_method, p_credential_hash, p_kdf_params
  );
$$;

CREATE OR REPLACE FUNCTION public.create_private_collection(
  p_name text,
  p_encrypted_name text,
  p_allowed_type text,
  p_unlock_method text,
  p_credential_hash text,
  p_key_salt text,
  p_kdf_params jsonb DEFAULT NULL
)
RETURNS public.private_collections
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.create_private_collection(
    p_name, p_encrypted_name, p_allowed_type, p_unlock_method, p_credential_hash, p_key_salt, p_kdf_params
  );
$$;

CREATE OR REPLACE FUNCTION public.attempt_collection_unlock(p_collection_id uuid, p_derived_hash text)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.attempt_collection_unlock(p_collection_id, p_derived_hash);
$$;

CREATE OR REPLACE FUNCTION public.delete_private_collection(p_collection_id uuid)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.delete_private_collection(p_collection_id);
$$;

-- Hash isolation: clients may not read or write verifiers or lockout counters.
REVOKE ALL ON TABLE public.security_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  user_id,
  vault_enabled,
  unlock_method,
  private_trigger_type,
  private_trigger_config,
  auto_lock_seconds,
  biometric_enabled,
  app_lock_enabled,
  biometric_login_enabled,
  security_question,
  failed_attempts,
  lockout_until,
  kdf_params,
  created_at,
  updated_at
) ON TABLE public.security_settings TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.security_settings FROM authenticated;

REVOKE ALL ON TABLE public.private_collections FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  user_id,
  name,
  encrypted_name,
  allowed_type,
  unlock_method,
  key_salt,
  kdf_params,
  failed_attempts,
  lockout_until,
  created_at,
  updated_at
) ON TABLE public.private_collections TO authenticated;

-- Function grants
REVOKE ALL ON FUNCTION private.get_or_create_security_settings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.get_my_security_settings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.setup_vault_credentials(text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_vault_credentials(text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_security_preferences(integer, text, jsonb, boolean, boolean, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.attempt_vault_unlock(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.attempt_security_answer(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.set_vault_security_question(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.reset_vault_credentials_with_answer(text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_private_collection(text, text, text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.attempt_collection_unlock(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_private_collection(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.get_or_create_security_settings() TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_my_security_settings() TO authenticated;
GRANT EXECUTE ON FUNCTION private.setup_vault_credentials(text, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_vault_credentials(text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_security_preferences(integer, text, jsonb, boolean, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION private.attempt_vault_unlock(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.attempt_security_answer(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.set_vault_security_question(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.reset_vault_credentials_with_answer(text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_private_collection(text, text, text, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.attempt_collection_unlock(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_private_collection(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_security_settings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.setup_vault_credentials(text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_vault_credentials(text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_security_preferences(integer, text, jsonb, boolean, boolean, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.attempt_vault_unlock(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.attempt_security_answer(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_vault_security_question(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_vault_credentials_with_answer(text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_private_collection(text, text, text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.attempt_collection_unlock(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_private_collection(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_my_security_settings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.setup_vault_credentials(text, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_vault_credentials(text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_security_preferences(integer, text, jsonb, boolean, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.attempt_vault_unlock(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.attempt_security_answer(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_vault_security_question(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_vault_credentials_with_answer(text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_private_collection(text, text, text, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.attempt_collection_unlock(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_private_collection(uuid) TO authenticated;
