-- Scott Hub: push subscriptions for the daily check-in reminder (03/12/2026).
-- Run once in the Supabase SQL editor. Safe to run again.
-- One row per phone that has the reminder switched on. The endpoint and keys
-- come from the browser; they are not secrets but are kept private by RLS.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_id text,
  created_at timestamptz not null default now(),
  first_sent_day date,   -- Europe/London day the 08:00 reminder went to this phone
  nudge_sent_day date    -- Europe/London day the 10:00 nudge went to this phone
);

alter table public.push_subscriptions enable row level security;
drop policy if exists owner_mfa on public.push_subscriptions;
create policy owner_mfa on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid() and public.is_mfa())
  with check (user_id = auth.uid() and public.is_mfa());
