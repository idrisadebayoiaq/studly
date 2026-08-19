-- Phase 14 follow-up: expose collection verifier salt without the hash.

ALTER TABLE public.private_collections
  ADD COLUMN IF NOT EXISTS credential_salt text;

UPDATE public.private_collections
SET credential_salt = NULLIF(split_part(credential_hash, ':', 1), '')
WHERE credential_salt IS NULL;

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
    credential_salt,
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
    split_part(p_credential_hash, ':', 1),
    p_key_salt,
    v_kdf
  )
  RETURNING * INTO v_result;

  v_result.credential_hash := '';
  RETURN v_result;
END;
$$;

GRANT SELECT (credential_salt) ON TABLE public.private_collections TO authenticated;
