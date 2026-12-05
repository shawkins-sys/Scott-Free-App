# Scott Hub (formerly Scott Free): Handover for a New Chat

Last updated: 05/12/2026. Current release: `sw.js` VERSION `sf-v168` (Exercise page in the phone bar in place of Tools; Lists and Tools cards on calm Home, six cards that fit one screen; morning exercises with Gemini animations; daily check-in reminder by push notification; spoken guidance for breathing and meditation). Check `git log` for anything newer, as more than one chat works on the app.

Use this file to start a fresh chat. It replaces the need to re-read the old conversation.

> **MODEL RULE (Scott, 25/11/2026): Claude Opus 5.5 must be used for everything on this project.** Every chat, build, review, test and any subagent or helper agent. If a chat is running on another model, switch to Opus 5.5 before starting work.

## 1. Starter prompt for the new chat

> Use Claude Opus 5.5 for this chat and for any agents. Continue building Scott Hub (formerly Scott Free). Read `claude/HANDOVER.md`, `claude/FUTURE-UPDATES.md`, `claude/EXERCISE-PLAN.md`, `claude/CALM-HOME-PLAN.md`, `claude/TOOLS-PLAN.md`, `claude/MORNING-PLAN.md` and `claude/scott-free-build-prompt.md` in this Project. Attach `shawkins-sys/scott-free-app` with push access and clone it. Next feature: <choose from the roadmap>. Confirm the design decisions with me first before building.

## 2. Project basics

- **What it is:** "Scott Hub" (renamed from "Scott Free" on 21/11/2026, display name and icon only; repo, URL, storage keys and developer dashboard names keep the old name), a personal life-hub PWA for Scott (UK).
- **Repo:** `shawkins-sys/scott-free-app` (public).
- **Live site:** https://shawkins-sys.github.io/Scott-Free-App/ (GitHub Pages).
- **Backend:** Supabase project `fkcnfgevtwemgokrjxrk`.
- **Brief:** `claude/scott-free-build-prompt.md` in the claude.ai Project (v2 plus section 14 addendum, now built).
- **Progress log:** `docs/PROGRESS.md` in the repo is the full, current record (up to sf-v168). The Project copy `claude/PROGRESS.md` was last synced at sf-v130 (03/12/2026) and is behind; read the repo copy for anything after that.

## 3. Working rules (must follow)

- **Use Claude Opus 5.5 for everything** (Scott, 25/11/2026): all chats, builds, reviews, tests and any subagents. Do not use another model.
- Build in phases. Stop after each phase with: summary, Scott's to-dos, Android test steps. Wait for "continue".
- Explain the approach before major steps and flag decisions. Ask where unclear (Scott likes multiple-choice questions with a recommended option).
- Be efficient with tokens: targeted edits, no full-file rewrites unless needed. Pause in larger tasks and ask Scott to "resume" or "continue".
- **Never use em dashes anywhere** (UI text, code comments, docs, commit messages).
- UK English, GBP, dates DD/MM/YYYY, timezone Europe/London.
- Bump `VERSION` in `sw.js` on every release, and add any new hub, tile or asset files to the service worker precache list. Essential since sf-v80: app files are served cache first, so a release only reaches devices when VERSION changes (the new worker precaches everything fresh with `cache: 'reload'`). Since sf-v124 the app reloads itself once when a new release takes over (waits if a text box or sheet is open).
- Before pushing: `git fetch --depth=50 origin main` and check for commits from other chats; if a push is refused, rebase on origin/main and take the next VERSION number.
- Update `docs/PROGRESS.md` in the repo after each phase or release.
- Commit messages end with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: <current session link>
  ```

## 4. Security rules (must follow)

- The repo is public. Never commit secrets.
- Allowed in front-end code only: Supabase URL and anon/publishable key, Google Client ID, Spotify Client ID, the Web Push public key (`config.js` `vapidPublicKey`).
- Everything else (calendar feed URLs, Spotify tokens and secret, `VAPID_PRIVATE_KEY`, the push cron secret) lives server-side in Supabase secrets, Vault or tables.
- **Never store bank account numbers, sort codes or card numbers anywhere.**
- Never put a client secret in the front end.
- All tables use RLS policy `owner_mfa` (requires aal2), except `spotify_auth`. Edge Functions check the user and aal2 themselves (the push `cron` action checks its own secret instead).

## 5. Standing behaviour rules

- Everything, Settings included, stays locked until the day's check-in is complete. No exceptions. This applies to every tile, page and future build (Scott, 21/11/2026): enforced for every tile in `core/grid.js` (`renderTile()`).
- App lock (phone and desktop): 4-digit PIN or fingerprint, asked when the app is opened or returned to after longer than a per-device limit (Settings, App lock: 1 min to 4 hours; default 2 hours). 5 wrong tries cause a 5-minute wait. Every device except the wall display.
- Wall display (tablet/TV): no app lock. Settings needs the hub PIN (Wellbeing optionally). Keeps the Tools page in its bar; has no Exercise page.
- Mood colours run soft red (1) to green (5). Emotional and work stress are reversed (1 = green). Warnings use the separate amber `--alert`.
- Sleep: 7 to 8 hours is good; below 7 or above 8 shows red.

## 6. Tech stack

- Plain HTML/CSS/JS ES modules, no build step. Hash router (`#/`, `#/hub/<id>`).
- Tile contents adapt to tile width with container queries (`.tile-body` is container `tile`, rem units).
- `registry.js` registers hubs and tiles. GridStack 14.1.0 tile grid (18px rows; tile defaultSize in 72px blocks scaled x4; saved items carry `s: 4`).
- `settings.data` (jsonb) holds preferences (also countdowns, notes, last done items, photo focus points, `reminder`, `exercise`).
- Service worker precaches shell plus all hub, tile and exercise animation files. Keeps `sf-cdn` and `sf-photos` caches across versions. Handles Web Push (`push`, `notificationclick`). Offline pill, localStorage `sf-today-checkin` fallback.
- WebAuthn platform authenticator for fingerprint. PBKDF2-SHA256 (150k) salted PIN hashes.
- Screen Wake Lock for the wall display, breathing, meditation and exercises (`holdScreenOn()` in `core/breathing.js`).
- Speech: Web Speech API, British voices (`core/voice.js`), one speaker switch per phone (`sf-voice`, default on) shared by breathing, meditation and exercises.
- Sounds: singing bowl made in Web Audio (`playBowl()` exported from `core/meditation.js`), no audio files.
- Libraries pinned on jsDelivr: Chart.js 4.6.1, PapaParse 5.7.0 (+esm), pdf.js 6.5.438 (blob module worker). `vendor/pico.js` (face detection, MIT) for photo framing.
- Integrations: Spotify Web API (PKCE, needs Premium), Google Photos Picker API, ical.js 2.1.0 in the calendar function, Open-Meteo weather, gov.uk bank holidays with a fallback list, Frankfurter currency rates, football-data.org and RSS in `morning`, Web Push (VAPID, no payload encryption).
- Edge Functions: `calendar-feed`, `spotify`, `photos-import`, `lights`, `morning`, `push`.
- Lights: Hue through Alexa via the Voice Monkey skill (free plan, 3 triggers). Device IDs in `supabase/functions/lights/index.ts`, token in secret `VOICEMONKEY_TOKEN`. Setup in `docs/LIGHTS-SETUP.md`.

## 7. File map (repo root)

**Core**
- `core/app.js`: router, hub bar (phone: Home, Morning, Wellbeing, Exercise, Settings; wall: Home, Morning, Wellbeing, Tools, Settings), Home, Tiles style "Tools" pill, wall mode start, hub PIN gate, app lock, `afterCheckin`, weekly card, offline pill, reload on new release.
- `core/wellbeing.js`: METRICS, `levelOf()`, check-ins (offline outbox, `saveCheckin({ day, late })` for missed days), phrases, settings helpers, `listCheckins`.
- `core/checkin.js`: check-in form (6 metrics, sleep range, habits, "Notes on yesterday"). Exercise is pre-ticked when a full exercise session was finished the day before.
- `core/applock.js`, `core/device.js` (`isPhoneDevice()`), `core/wall.js`, `core/hubpin.js`, `core/frame.js` (wall photo frame).
- `core/launch.js`: home screen shortcut (`?go=checkin`), Share to Scott Hub, reminder taps (`from=reminder`).
- `core/push.js`: check-in reminder on this phone (settings in `settings.data.reminder`; `turnOn()`, `turnOff()`, `sendTest()`).
- `core/voice.js`: spoken guidance and the speaker button.
- `core/breathing.js`, `core/meditation.js` (Meditation and grounding; exports `playBowl`, `getChimeSetting`).
- `core/exercise-data.js`: morning exercise routines (plain data), levels, per move settings, `buildSession()` (10 / 15 / 20 minutes), progress in `settings.data.exercise` (device copy `sf-exercise`).
- `core/exercise.js`: the exercise player (`runExercise(routineId, { minutes })` for full sessions, `runExercise(null, { move })` for one move).
- `core/exercise-figures.js`: animations. `FRAMES` (Gemini clips as WebP sprite sheets in `assets/exercise/`) first, else the drawn SVG figure (`FIGURES`), else a standing placeholder. `mountFigure(el, id, { mirror })` and `frame(phase)`.
- `core/calm.js`: calm Home and calm pages (phone only): `CALM_PAGES`, `CALM_SUB`, `useCalm()`, `homeStyle()`. `core/calm-cards.js`: the six glass cards under the photo (Weather, Music, Lists, Tools, Lights, Calendar). `core/calm-upnext.js`: Up next card.
- `core/morning.js`, `core/timers.js`, `core/alarms.js` (wall), `core/keydates.js` (also `formatKey`), `core/calendar.js`, `core/quiet-lines.js`, `core/shopping.js`, `core/countdowns.js`, `core/notes.js`, `core/lastdone.js`, `core/habits.js`, `core/livedot.js`, `core/applink.js`, `core/background.js`, `core/photo-focus.js`, `core/face-focus.js`, `core/spotify.js`, `core/music.js`, `core/music-resume.js`, `core/trends.js`, `core/weekly.js`, `core/money.js` (renewals card only; rest archived on branch `money-archive`).
- `core/theme.css`: theme, `--lvl-1` to `--lvl-5`, `--alert`, calm styles, exercise styles (`.ex-*`).

**Hubs**
- `hubs/morning/`, `hubs/wellbeing/` (History, trends, weekly, Box breathing, Meditation and grounding), `hubs/exercise/` (Exercise page and the move settings sheet), `hubs/plan/` (shown as "Tools"; id, route and storage keep "plan"; reached on the phone from the Home Tools card at `#/hub/plan`), `hubs/settings/` (calm list with a page per section; Daily routine also has Check-in reminder `reminder.js`).

**Tiles:** `tiles/weather`, `tiles/photos`, `tiles/calendar`, `tiles/music`, `tiles/lights`.

**Server:** `supabase/functions/{calendar-feed,spotify,photos-import,lights,morning,push}/index.ts`; SQL in `supabase/*.sql` (shopping, habits, push, push-cron).

**Assets:** `assets/bg/` (background scenes), `assets/exercise/` (exercise animation sprite sheets).

**Docs:** `README.md`, `docs/PROGRESS.md`, `docs/ANDROID-TESTING.md`, `docs/CALENDAR-SETUP.md`, `docs/SPOTIFY-SETUP.md`, `docs/GOOGLE-PHOTOS-SETUP.md`, `docs/LIGHTS-SETUP.md`, `docs/MORNING-SETUP.md`.

## 8. Testing approach

- Headless Chrome via Playwright (`/usr/bin/google-chrome`), context with `service_workers='block'`, Chrome launched with `--no-proxy-server`, `127.0.0.1`.
- For one module or page, a small stub folder is quickest: copy the modules, replace `core/wellbeing.js` with a stub exporting `getSettings`, `updateSettings` and `esc` (keeps state in `window.__settings`), add a stub `core/supabase.js`, start `python3 -m http.server 8766` in that folder in the same command as the test (servers do not survive between commands), and give the page `<div id="overlay" hidden>`.
- Timed players: `page.clock.install()` then `clock.run_for(ms)`; call players with `void` inside `page.evaluate()`.
- Exercise animations: check a Gemini GIF by frame differences from frame 0 (a clean loop ends near 0) and a contact sheet of key frames before adding it.
- Check light and dark mode for visual changes.

## 9. Scott's outstanding setup

- **Done:** Lights, Calendar, Google Photos, Spotify, Morning (football token), check-in reminder (keys, `push` deployed, `push-cron.sql` run; test notification arrived 04/12/2026).
- **Still to confirm on the phone:** bank holidays and currency rates load; Meditation sounds; the morning exercises (voice, bowl, pause on leaving the app, animations, the Exercise tick in the next check-in); the scheduled 08:00 reminder and 10:00 nudge.
- **Wall display:** set the hub PIN from the phone, then test on a tablet.
- Redeploy `morning` after any change to `supabase/functions/morning/index.ts`, and `push` after any change to `supabase/functions/push/index.ts`.

## 10. Features (summary; details in the repo PROGRESS)

- **Lists** (built 17/11/2026): shown as "Lists" (code and tables keep shopping_ names); opens from the Home Lists card or the Tools page. Future: family sharing (needs a `shopping_list_members` table and an MFA decision).
- **Habit questions** (21/11/2026): required questions about yesterday in the check-in; patterns in Wellbeing trends.
- **Tools page** (25 to 26/11/2026, `claude/TOOLS-PLAN.md`): Coming up card and nine tool tiles in glass sheets. Since 05/12/2026 off the phone bar; opened from the Home Tools card (calm style) or the Tools pill (Tiles style).
- **Wellbeing exercises:** Box breathing and Meditation and grounding (5-4-3-2-1, Body scan, Muscle release), singing bowl sounds, spoken guidance (sf-v138).
- **Check-in reminder** (sf-v131 to sf-v144, phase 2 04/12/2026): Web Push at 08:00 with a 10:00 nudge if not tapped and not checked in, nothing after 12:00, phone only. `push` function action `cron` every 5 minutes via pg_cron (secret in a private table). More reminder types parked (FUTURE-UPDATES item 9).
- **Morning exercises and the Exercise page** (sf-v145 to sf-v168; `claude/EXERCISE-PLAN.md`, FUTURE-UPDATES items 10 and 11): two alternating routines, Upper body (A) and Core and back (B); full sessions of 10, 15 or 20 minutes (Scott's settings are the 10 minute base), either routine started directly, or one move on its own; per move level (3), sets, work, rest, include, reset; Step down and Step up any time, step up nudge after 6 sessions; full sessions tick Exercise in the next check-in and set the next routine; single moves do not. Base moves all animated with Scott's Gemini clips; higher levels still drawn (knee and full press-ups, partial and full pike press-ups, dips legs straight, superman with arm pulses). Moves swapped because Gemini could not animate them: doorway stretch, thread the needle, open book, reverse snow angels, child's pose with side reach.
- **Calm Home** (`claude/CALM-HOME-PLAN.md`): photo card, six glass cards in a 2 by 3 grid (66px), Up next. With a photo showing, Home is one screen tall and the photo shrinks (not below 170px) so the cards fit without scrolling (sf-v168).
- **Background images** (9 scenes): add an entry to `SCENES` in `core/background.js`; prompts and steps in `claude/BACKGROUND-PROMPTS.md`. Phone images 1080 px wide, wall 2560x1592, WebP about 78.
- **Morning page** (`claude/MORNING-PLAN.md`): Man Utd, PL and CL results, headlines, One good thing, On this day.

## 11. Next step (updated 05/12/2026)

1. **Scott uses the Exercise page for a few days** and sends one batch of adjustments.
2. **Six higher-level exercise animations** (Gemini prompts in the same pattern as item 11 in FUTURE-UPDATES): knee press-ups, full press-ups, partial pike press-ups, full pike press-ups, dips legs straight, superman with arm pulses.
3. **Exercise in Wellbeing trends** (days after a morning session vs mood and energy) once there are a couple of weeks of sessions.
4. **Decide what to do with the Project copy of PROGRESS** (behind since sf-v130): sync it in full, or replace it with a pointer to the repo copy.
5. **Morning Phase 3 polish** (list in `claude/MORNING-PLAN.md`).
6. **Parked ideas** (FUTURE-UPDATES): more phone reminders (item 9), Lights on the Hue Remote API (item 6), Tesla sync (item 4), alarms set from the phone, family sharing for lists.
