-- Scott Hub: scheduled check-in reminder (Phase 2, 04/12/2026).
-- Run once in the Supabase SQL editor, after supabase/push.sql. Safe to run again.
-- Every 5 minutes pg_cron calls the push function, which sends the 08:00
-- reminder and the 10:00 nudge to anyone due, and nothing after 12:00.

-- 1. Extensions (also on the dashboard: Database, Extensions).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- 2. A random secret, made and kept inside Supabase Vault. Nobody needs to copy it.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'push_cron_secret')
where not exists (select 1 from vault.secrets where name = 'push_cron_secret');

-- 3. The push function checks the secret through this (server only).
create or replace function public.push_cron_ok(secret text)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets
                 where name = 'push_cron_secret' and decrypted_secret = secret);
$$;
revoke execute on function public.push_cron_ok(text) from public, anon, authenticated;
grant execute on function public.push_cron_ok(text) to service_role;

-- 4. The schedule: every 5 minutes.
select cron.unschedule('checkin-reminder')
where exists (select 1 from cron.job where jobname = 'checkin-reminder');
select cron.schedule('checkin-reminder', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://fkcnfgevtwemgokrjxrk.supabase.co/functions/v1/push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')),
    body := '{"action":"cron"}'::jsonb
  );
$job$);
