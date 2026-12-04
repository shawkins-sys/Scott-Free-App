# Check-in reminder: setup

## Phase 1 (once)
1. Open https://shawkins-sys.github.io/Scott-Free-App/tools/vapid-keys.html and tap Make keys. Make them once only.
2. Supabase, Edge Functions, Secrets: add `VAPID_PRIVATE_KEY` (private key, 43 characters). Never share it. The public key goes in `config.js` and in `PUBLIC_KEY` in the push function.
3. Send the public key to Claude to put in `config.js`.
4. Supabase, SQL editor: run `supabase/push.sql`.
5. Deploy the function `push` from `supabase/functions/push/index.ts` with Verify JWT off (it checks the user and MFA itself).
6. On the phone: Settings, Daily routine, Check-in reminder, switch on, Allow, Send a test.

## Phase 2
Added when the scheduled run is built.
