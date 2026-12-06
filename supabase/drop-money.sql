-- Scott Hub: delete the old Money data (audit S4, Scott's decision 06/12/2026).
-- The Money tab was removed on 22/11/2026. This permanently deletes the
-- payments, transactions, bank imports, merchant rules, payday overrides and
-- categories. It cannot be undone.
--
-- BEFORE RUNNING:
--   1. Tools: if the "Copy renewal dates" card is still showing, copy any
--      renewal dates you want into Key dates first. The card reads the
--      payments table and will not appear again once this has run.
--   2. Optional: Table Editor > payments (and transactions) > Export to CSV
--      if you want a private copy kept off the app.
--
-- Run once in the Supabase SQL editor. Safe to run again.

drop table if exists public.merchant_rules cascade;
drop table if exists public.transactions cascade;
drop table if exists public.imports cascade;
drop table if exists public.payday_overrides cascade;
drop table if exists public.payments cascade;
drop table if exists public.categories cascade;
