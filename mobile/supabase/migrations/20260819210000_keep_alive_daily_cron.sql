-- Daily keep-alive so the hosted project stays active (pauses after inactivity).
-- Function lives in an unexposed schema; cron runs as the database owner.

create schema if not exists internal;

revoke all on schema internal from public, anon, authenticated;
grant usage on schema internal to postgres;

create table if not exists internal.keep_alive (
  id integer primary key default 1,
  last_ping_at timestamptz not null default now()
);

insert into internal.keep_alive (id, last_ping_at)
values (1, now())
on conflict (id) do nothing;

alter table internal.keep_alive enable row level security;

create or replace function internal.ping_keep_alive()
returns timestamptz
language sql
security definer
set search_path = internal
as $$
  update internal.keep_alive
  set last_ping_at = now()
  where id = 1
  returning last_ping_at;
$$;

revoke all on function internal.ping_keep_alive() from public, anon, authenticated;
grant execute on function internal.ping_keep_alive() to postgres;

select cron.unschedule(jobid)
from cron.job
where jobname = 'studly-keep-alive-daily';

select cron.schedule(
  'studly-keep-alive-daily',
  '0 8 * * *',
  $$select internal.ping_keep_alive()$$
);
