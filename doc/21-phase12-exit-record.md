# Phase 12 Exit Record — Finance, Receipts and Reports

Date: 2026-08-17

## Delivered

- Owner-private expense categories, funding sources, expenses and receipts.
- Explicit finance labels: self reported, receipt attached and verified.
- Receipt/PDF upload with OCR review state; accepting OCR never claims independent verification.
- Point-in-time finance reports, PDF export and expiring/revocable opaque share tokens.
- Share access audit events and owner-visible share-link lifecycle.
- Finance primary navigation and Home summary.

## Live migrations

- `20260817120259_phase12_finance`
- `20260817121231_phase12_finance_rpcs_rls`
- `20260817123416_phase12_finance_hardening`

## Security verification

- RLS enabled on all seven finance tables.
- Anonymous table reads are denied and authenticated direct writes are revoked.
- Owner mutations use public SECURITY INVOKER wrappers over private SECURITY DEFINER helpers.
- Share tokens are random, stored only as SHA-256 hashes, expire, can be revoked and log access.
- No student RPC can assign `verified`; attaching a receipt only assigns `receipt_attached`.

## Exit decision

Finance remains private unless the owner creates a time-limited report link. Receipt evidence,
OCR review and independent verification are represented as distinct states. Phase 12 is complete.
