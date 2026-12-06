// Scott Hub service worker.
// App files: cache first (fast start). Every release bumps VERSION, so the
// browser installs this worker again and it downloads the whole new set fresh
// (bypassing the browser's own cache) before taking over; the new version
// shows the next time the app is opened. Pinned CDN libraries: cache first. Supabase and other
// APIs are never cached here.

const VERSION = 'sf-v190';
const SHELL_CACHE = `${VERSION}-shell`;
// Pinned library versions never change, so this cache survives app updates.
const CDN_CACHE = 'sf-cdn';
const BG_CACHE = 'sf-bg'; // background art: saved on first view, kept across releases
// Keep in step with core/background.js (same ?v= values).
const BG_FALLBACK = ['./assets/bg/beach-phone-day.webp?v=2', './assets/bg/beach-phone-night.webp?v=2'];

const SHELL = [
  './',
  './index.html',
  './config.js',
  './registry.js',
  './manifest.webmanifest',
  './core/app.js',
  './core/auth.js',
  './core/supabase.js',
  './core/date.js',
  './core/grid.js',
  './core/icons.js',
  './core/layout-store.js',
  './core/overlay.js',
  './core/wellbeing.js',
  './core/checkin.js',
  './core/calendar.js',
  './core/keydates.js',
  './core/shopping.js',
  './core/timers.js',
  './core/alarms.js',
  './core/morning.js',
  './hubs/morning/index.js',
  './hubs/settings/morning.js',
  './core/habits.js',
  './core/livedot.js',
  './core/applink.js',
  './core/backup.js',
  './core/background.js',
  './core/calm.js',
  './core/calm-cards.js',
  './core/calm-upnext.js',
  './core/music-resume.js',
  './hubs/settings/homestyle.js',
  './hubs/settings/calm.js',
  './hubs/settings/framing.js',
  './core/quiet-lines.js',
  './core/google.js',
  './core/money.js',
  './core/spotify.js',
  './core/music.js',
  './core/breathing.js',
  './core/meditation.js',
  './core/exercise.js',
  './core/exercise-data.js',
  './core/exercise-figures.js',
  './assets/exercise/pressup-incline.webp',
  './assets/exercise/pike.webp',
  './assets/exercise/planktaps.webp',
  './assets/exercise/dips-bent.webp',
  './assets/exercise/armcircles.webp',
  './assets/exercise/catcow.webp',
  './assets/exercise/chestopener.webp',
  './assets/exercise/ceilingreach.webp',
  './assets/exercise/childpose.webp',
  './assets/exercise/neckrolls.webp',
  './assets/exercise/kneelingsuperman.webp',
  './assets/exercise/ytw.webp',
  './assets/exercise/superman.webp',
  './assets/exercise/chestlift.webp',
  './assets/exercise/plank.webp',
  './assets/exercise/cobra.webp',
  './assets/exercise/crossbody.webp',
  './core/voice.js',
  './assets/voice/bodyscan-01.mp3',
  './assets/voice/bodyscan-02.mp3',
  './assets/voice/bodyscan-03.mp3',
  './assets/voice/bodyscan-04.mp3',
  './assets/voice/bodyscan-05.mp3',
  './assets/voice/bodyscan-06.mp3',
  './assets/voice/bodyscan-07.mp3',
  './assets/voice/bodyscan-08.mp3',
  './assets/voice/bodyscan-09.mp3',
  './assets/voice/bodyscan-10.mp3',
  './assets/voice/breathe-hold.mp3',
  './assets/voice/breathe-in.mp3',
  './assets/voice/breathe-out.mp3',
  './assets/voice/end-breathing.mp3',
  './assets/voice/sleep-01.mp3',
  './assets/voice/sleep-02.mp3',
  './assets/voice/sleep-03.mp3',
  './assets/voice/sleep-04.mp3',
  './assets/voice/sleep-05.mp3',
  './assets/voice/sleep-06.mp3',
  './assets/voice/sleep-07.mp3',
  './assets/voice/sleep-08.mp3',
  './assets/voice/reset-01.mp3',
  './assets/voice/reset-02.mp3',
  './assets/voice/reset-03.mp3',
  './assets/voice/reset-04.mp3',
  './assets/voice/cue-ten-left.mp3',
  './assets/voice/cue-countdown.mp3',
  './assets/voice/ex-switch-sides.mp3',
  './assets/voice/ex-set-2.mp3',
  './assets/voice/ex-set-3.mp3',
  './assets/voice/ex-set-4.mp3',
  './assets/voice/ex-set-5.mp3',
  './assets/voice/ex-set-6.mp3',
  './assets/voice/ex-set-7.mp3',
  './assets/voice/ex-set-8.mp3',
  './assets/voice/ex-rest.mp3',
  './assets/voice/ex-rest-more.mp3',
  './assets/voice/ex-end-session.mp3',
  './assets/voice/ex-next-neck-and-shoulder-rolls.mp3',
  './assets/voice/ex-next-kneeling-superman.mp3',
  './assets/voice/ex-next-y-t-w-raises.mp3',
  './assets/voice/ex-next-y-t-w-raises-with-a-hold.mp3',
  './assets/voice/ex-next-y-t-w-raises-long-hold.mp3',
  './assets/voice/ex-next-superman-hold.mp3',
  './assets/voice/ex-next-superman-with-arm-pulses.mp3',
  './assets/voice/ex-next-long-superman-hold.mp3',
  './assets/voice/ex-next-prone-chest-lift.mp3',
  './assets/voice/ex-next-plank.mp3',
  './assets/voice/ex-next-plank-50-seconds.mp3',
  './assets/voice/ex-next-plank-60-seconds.mp3',
  './assets/voice/ex-next-cobra-stretch.mp3',
  './assets/voice/ex-next-cross-body-shoulder-stretch.mp3',
  './assets/voice/ex-next-shoulder-rolls-and-arm-circles.mp3',
  './assets/voice/ex-next-cat-cow.mp3',
  './assets/voice/ex-next-incline-press-ups.mp3',
  './assets/voice/ex-next-knee-press-ups.mp3',
  './assets/voice/ex-next-press-ups.mp3',
  './assets/voice/ex-next-pike-hold.mp3',
  './assets/voice/ex-next-partial-pike-press-ups.mp3',
  './assets/voice/ex-next-pike-press-ups.mp3',
  './assets/voice/ex-next-plank-shoulder-taps.mp3',
  './assets/voice/ex-next-tricep-dips-knees-bent.mp3',
  './assets/voice/ex-next-tricep-dips-legs-straight.mp3',
  './assets/voice/ex-next-slow-tricep-dips.mp3',
  './assets/voice/ex-next-behind-back-chest-opener.mp3',
  './assets/voice/ex-next-all-fours-reach-to-the-ceiling.mp3',
  './assets/voice/ex-next-childs-pose.mp3',
  './assets/voice/ex-superman-hold.mp3',
  './assets/voice/ex-superman-with-arm-pulses.mp3',
  './assets/voice/ex-long-superman-hold.mp3',
  './assets/voice/ex-prone-chest-lift.mp3',
  './assets/voice/ex-plank.mp3',
  './assets/voice/ex-plank-50-seconds.mp3',
  './assets/voice/ex-plank-60-seconds.mp3',
  './assets/voice/ex-cobra-stretch.mp3',
  './assets/voice/ex-cross-body-shoulder-stretch.mp3',
  './assets/voice/ex-tricep-dips-legs-straight.mp3',
  './assets/voice/ex-slow-tricep-dips.mp3',
  './assets/voice/ex-behind-back-chest-opener.mp3',
  './assets/voice/ex-all-fours-reach-to-the-ceiling.mp3',
  './assets/voice/ex-childs-pose.mp3',
  './assets/voice/ex-neck-and-shoulder-rolls.mp3',
  './assets/voice/ex-kneeling-superman.mp3',
  './assets/voice/ex-y-t-w-raises.mp3',
  './assets/voice/ex-y-t-w-raises-with-a-hold.mp3',
  './assets/voice/ex-y-t-w-raises-long-hold.mp3',
  './assets/voice/ex-shoulder-rolls-and-arm-circles.mp3',
  './assets/voice/ex-cat-cow.mp3',
  './assets/voice/ex-incline-press-ups.mp3',
  './assets/voice/ex-knee-press-ups.mp3',
  './assets/voice/ex-press-ups.mp3',
  './assets/voice/ex-pike-hold.mp3',
  './assets/voice/ex-partial-pike-press-ups.mp3',
  './assets/voice/ex-pike-press-ups.mp3',
  './assets/voice/ex-plank-shoulder-taps.mp3',
  './assets/voice/ex-tricep-dips-knees-bent.mp3',
  './assets/voice/end-meditation.mp3',
  './assets/voice/muscle-01.mp3',
  './assets/voice/muscle-02.mp3',
  './assets/voice/muscle-03.mp3',
  './assets/voice/muscle-04.mp3',
  './assets/voice/muscle-05.mp3',
  './assets/voice/muscle-06.mp3',
  './assets/voice/muscle-07.mp3',
  './assets/voice/muscle-08.mp3',
  './assets/voice/muscle-09.mp3',
  './assets/voice/muscle-10.mp3',
  './assets/voice/muscle-11.mp3',
  './assets/voice/muscle-12.mp3',
  './assets/voice/muscle-13.mp3',
  './assets/voice/muscle-14.mp3',
  './assets/voice/muscle-15.mp3',
  './assets/voice/muscle-16.mp3',
  './assets/voice/preview.mp3',
  './assets/voice/senses-01.mp3',
  './assets/voice/senses-02.mp3',
  './assets/voice/senses-03.mp3',
  './assets/voice/senses-04.mp3',
  './assets/voice/senses-05.mp3',
  './assets/voice/senses-06.mp3',
  './assets/voice/senses-07.mp3',
  './core/launch.js',
  './core/push.js',
  './hubs/settings/reminder.js',
  './hubs/settings/summaries.js',
  './core/trends.js',
  './core/weekly.js',
  './core/applock.js',
  './core/device.js',
  './core/wall.js',
  './core/frame.js',
  './core/hubpin.js',
  './core/theme.css',
  './hubs/exercise/index.js',
  './hubs/plan/index.js',
  './hubs/plan/shopping.js',
  './hubs/plan/timers.js',
  './hubs/plan/alarms.js',
  './hubs/plan/renewals.js',
  './hubs/plan/tools.js',
  './hubs/plan/countdowns.js',
  './core/countdowns.js',
  './hubs/plan/notes.js',
  './core/notes.js',
  './hubs/plan/lastdone.js',
  './core/lastdone.js',
  './hubs/plan/calc.js',
  './hubs/plan/units.js',
  './hubs/plan/currency.js',
  './hubs/settings/timers.js',
  './hubs/settings/index.js',
  './hubs/settings/music.js',
  './hubs/settings/phrases.js',
  './hubs/settings/habits.js',
  './hubs/settings/background.js',
  './hubs/settings/wall.js',
  './hubs/settings/backup.js',
  './hubs/settings/slideshow.js',
  './hubs/wellbeing/index.js',
  './hubs/wellbeing/trends.js',
  './tiles/calendar/index.js',
  './tiles/photos/index.js',
  './core/photo-focus.js',
  './core/face-focus.js',
  './vendor/pico.js',
  './assets/face/facefinder',
  './tiles/weather/index.js',
  './tiles/music/index.js',
  './tiles/lights/index.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/badge-96.png',
];

const CDN_HOSTS = ['cdn.jsdelivr.net', 'esm.sh'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      // The beach is the offline fallback background, so it is always saved.
      .then(() => caches.open(BG_CACHE)).then((c) => c.addAll(BG_FALLBACK).catch(() => null))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  // Old app caches are removed. Photos and pinned libraries are kept across updates.
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => !k.startsWith(VERSION) && k !== 'sf-photos' && k !== CDN_CACHE && k !== BG_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin && url.pathname.includes('/assets/bg/')) {
    event.respondWith(cacheFirst(req, BG_CACHE));
  } else if (url.origin === self.location.origin) {
    event.respondWith(appFile(req));
  } else if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(req));
  }
  // Anything else (Supabase, weather, etc.) goes straight to the network.
});

// Saved copy from this release if there is one, otherwise the network (and
// keep it for next time). Navigations (any path or ?query) get index.html.
async function appFile(req) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true })
    || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
  if (hit) return hit;
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok && req.mode !== 'navigate') cache.put(req, res.clone());
    return res;
  } catch {
    throw new Error('Offline and not cached');
  }
}

async function cacheFirst(req, name = CDN_CACHE) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

// ---------- Check-in reminder (push notifications, 03/12/2026) ----------
// Pushes arrive with no payload, so the wording lives here. The nudge uses the
// same tag, so it replaces the first reminder rather than stacking. A payload
// (JSON { title, body, tag, url }) is accepted for later reminder types.
self.addEventListener('push', (event) => {
  let msg = {};
  try { msg = event.data ? event.data.json() : {}; } catch { msg = {}; }
  const title = msg.title || 'Morning check-in';
  event.waitUntil(self.registration.showNotification(title, {
    body: msg.body || "A minute when you're ready.",
    icon: './icons/icon-192.png',
    badge: './icons/badge-96.png',
    tag: msg.tag || 'checkin',
    renotify: true,
    data: { url: msg.url || './?go=checkin&from=reminder' },
  }));
});

// Tap: focus the open app (it opens the check-in and records the tap), or
// open it at the check-in. Dismissing does nothing, so the nudge still comes.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = wins.find((w) => w.url.startsWith(self.registration.scope));
    if (win) {
      await win.focus();
      win.postMessage({ type: 'reminder-tap' });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
