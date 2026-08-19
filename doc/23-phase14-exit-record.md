# Phase 14 Exit Record — Secret/Private Area Hardening

Date: 2026-08-18

## Delivered

- Hidden long-press trigger preserved on Home avatar; respects configured trigger type.
- Two-layer vault locks retained: vault unlock plus per-collection PIN/pattern keys.
- Server-side vault credential RPCs with hash isolation (clients no longer read/write `pin_hash`, `pattern_hash`, or `credential_hash`).
- Atomic vault and collection lockout via `attempt_vault_unlock` / `attempt_collection_unlock`.
- Stronger scrypt KDF defaults (N=16384) with persisted `kdf_params`; legacy v1 unlock still supported.
- Encrypted item/collection titles (`encrypted_title`, `encrypted_name`) with plaintext cleared server-side.
- Chunked AES-GCM file format (`ST14` header) for large private uploads with 50 MB server cap.
- Private uploads require `media_asset_id`; validated through `validate_media_asset`.
- Lock/logout clears in-memory keys, decrypted React Query cache, and private cache files (best-effort overwrite).
- Generic private notification previews in app, DB trigger, and `send-push` edge function.

## Live migrations

- `20260818164400_phase14_private_vault`
- `20260818164500_phase14_private_vault_rpcs_rls`
- `20260818164600_phase14_private_vault_hardening`
- `20260818164700_phase14_private_vault_search_path`
- Remote equivalents applied via Supabase MCP (`phase14_private_vault*`, `phase14_private_vault_rpcs_part2`, `phase14_private_vault_collections`, `phase14_private_vault_wrappers_grants`, `phase14_private_vault_hardening`, `phase14_strip_collection_hash`, `phase14_private_vault_search_path`)

## Security verification

- `security_settings` and `private_collections` credential hashes are not selectable by authenticated clients.
- Vault mutations route through SECURITY INVOKER public wrappers over private SECURITY DEFINER helpers.
- Private notification insert trigger strips sensitive title/body/data before persistence.
- Private file rows enforce `media_asset_id` for storage-backed items.
- Client vault session purge runs on manual lock, background, and sign-out.

## Exit decision

Lock/logout clears plaintext/session material. Cryptographic parameters reviewed and upgraded without breaking legacy vaults. Private notifications never expose item content in previews. Phase 14 is complete.
