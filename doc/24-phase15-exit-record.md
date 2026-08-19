# Phase 15 Exit Record — Moderation and Upload Safety

Date: 2026-08-18

## Delivered

- Server-side upload validation with per-purpose MIME allowlists, size caps, and dangerous-type quarantine.
- Clients cannot self-approve `media_assets.moderation_status`; trusted review uses a transaction-local GUC.
- Shared academic, chat, community, and public-bucket delivery requires `moderation_status = 'approved'`.
- Rejected, quarantined, and flagged files are blocked from signed URL helpers and Storage SELECT policies.
- Immutable `media_moderation_events` plus admin `review_media_asset` (approve / reject / quarantine / release).
- Human review queue expanded for media and academic discussions; `submit_content_report` is the reporting RPC.
- `media-upload` sniffs PE/ELF/HTML/SVG/script magic bytes before storing bytes.
- Academic community guidelines updated; discussions can be reported; moderators can review quarantined files.

## Malware / dangerous document strategy

- Block executables, scripts, HTML/SVG, macro-enabled Office, and archives on shared uploads.
- Private vault still allows encrypted `octet-stream` blobs (content cannot be scanned after encryption) but blocks dangerous filenames/types before storage.
- This is type-and-signature safety, not an antivirus product. Unknown shared MIME types are quarantined rather than delivered.

## Live migrations

- `20260818151830_phase15_moderation_hardening` (already live)
- Remote follow-ups: `phase15_moderation_delivery`, `phase15_validate_media_asset`, `phase15_can_deliver_media`, `phase15_moderation_triggers_rls`, `phase15_storage_delivery_policies`, `phase15_content_reports`, `phase15_review_media_grants`
- Local SQL: `20260818233000_phase15_moderation_delivery.sql`, `20260818233100_phase15_moderation_policies.sql`, `20260818233200_phase15_moderation_review.sql`

## Security verification

- Quarantined test asset: `can_deliver_media_asset` returned false for the owner.
- Storage helper blocks non-admin reads when `moderation_status` is quarantined/rejected/flagged.
- Shared `media_assets` SELECT policies require `approved`.
- `npm run test:media` covers dangerous MIME/extension rejection.

## Exit decision

Rejected and quarantined shared content cannot be delivered. Phase 15 is complete.
