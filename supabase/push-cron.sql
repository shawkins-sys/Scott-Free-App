-- Scott Hub: scheduled check-in reminder (Phase 2, 04/12/2026; revised 05/12/2026).
-- Run once in the Supabase SQL editor, after supabase/push.sql. Safe to run again.
-- Every 5 minutes pg_cron calls the push function, which sends the 08:00
-- reminder and the 10:00 nudge to anyone due, and nothing after 12:00.
-- 05/12/2026: the Vault check returned false inside its function, so the secret
-- now sits in a private table (RLS on, no policies: only the server can read it).

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_cron (
  id int primary key default 1 check (id = 1),
  secret text not null
);
alter table public.push_cron enable row level security;
insert into public.push_cron (id, secret)
values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

-- Earlier Vault version, no longer used.
drop function if exists public.push_cron_ok(text);

select cron.unschedule('checkin-reminder')
where exists (select 1 from cron.job where jobname = 'checkin-reminder');
select cron.schedule('checkin-reminder', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://fkcnfgevtwemgokrjxrk.supabase.co/functions/v1/push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select secret from public.push_cron where id = 1)),
    body := '{"action":"cron"}'::jsonb
  );
$job$);
