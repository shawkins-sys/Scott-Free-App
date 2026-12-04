# Check-in reminder: setup

## Phase 1 (done 04/12/2026)
1. Key page: https://shawkins-sys.github.io/Scott-Free-App/tools/vapid-keys.html, Make keys.
2. Supabase, Edge Functions, Secrets: `VAPID_PRIVATE_KEY` (private key, 43 characters). Never share it. The public key goes in `config.js` `vapidPublicKey` and `PUBLIC_KEY` in the push function.
3. SQL editor: run `supabase/push.sql`.
4. Deploy the function `push` with Verify JWT off.
5. Phone: Settings, Daily routine, Check-in reminder, switch on, Send a test.

## Phase 2 (scheduled run)
1. SQL editor: run `supabase/push-cron.sql`.
2. Redeploy `push` with the latest code (Verify JWT off).
3. Check: Integrations or Database, Cron: job `checkin-reminder`, runs every 5 minutes, recent runs succeeded.
If new keys are ever made: update the private key secret, both public key copies, redeploy, and switch the reminder off and on on the phone.
