-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260814002603  Name: welcome_sent_and_notif_helpers

alter table public.profiles add column if not exists welcome_sent_at timestamptz;
create index if not exists notifications_user_unread_idx on public.notifications (user_id) where read_at is null;
