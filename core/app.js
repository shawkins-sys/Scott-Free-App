// App bootstrap: routing between Home and hubs, hub bar, service worker.
import { captureLaunch, handleLaunch, launchCheckin } from './launch.js';
import { startPush } from './push.js';
import { CONFIG } from '../config.js';
import { hubs } from '../registry.js';
import { icons } from './icons.js';
import { greeting, friendlyDate, todayKey } from './date.js';
import { mountGrid, currentDevice } from './grid.js';
import { requireAuth, signOut } from './auth.js';
import { getTodayCheckin, checkinDoneToday, pickDailyPhrase, getDisplayPhrase, flushCheckins, checkinsWaiting } from './wellbeing.js';
import { renderCheckinForm } from './checkin.js';
import { captureGoogleReturn } from './google.js';
import { captureSpotifyReturn } from './spotify.js';
import { startMorningMusic, maybeReconnectPrompt } from './music.js';
import { breathingNeeded, runBreathing } from './breathing.js';
import { renderWeeklyCard } from './weekly.js';
import { ensureUnlocked, watchAway, clearLock } from './applock.js';
import { isWall } from './device.js';
import { startWallMode, tickClock } from './wall.js';
import { needsPin, isUnlocked, noteRoute, setRelockHandler, renderPinGate } from './hubpin.js';
import { renderQuietLines } from './quiet-lines.js';
import { startLiveDot, liveDotHtml } from './livedot.js';
import { applySavedBackground, startBackground } from './background.js';
import { startTimers, renderTimerLine } from './timers.js';
import { useCalm, useCalmPage, CALM_SUB, syncHomeStyle, calmHomeHtml, revealCalm, resetCalm } from './calm.js';

const view = document.getElementById('view');
const hubbar = document.getElementById('hubbar');
let gridCtl = null;
let calmOn = false; // Home is showing the calm layout (phone)

document.title = CONFIG.appName;

// Hubs stay locked until today's check-in is saved (brief 4.3).
export function hubsLocked() {
  return !checkinDoneToday();
}

async function showPhrase() {
  const slot = document.getElementById('phrase-slot');
  if (!slot) return;
  try { slot.textContent = await getDisplayPhrase(); }
  catch (err) { console.warn('Phrase not loaded', err); }
}

// Runs after the check-in is first saved today: daily phrase, then box
// breathing if either stress rating is 5, then morning music.
async function afterCheckin(entry) {
  try { await pickDailyPhrase(entry.metrics); }
  catch (err) { console.warn('Daily phrase not picked', err); }
  if (breathingNeeded(entry.metrics)) {
    try { await runBreathing(); } catch (err) { console.warn('Breathing did not run', err); }
  }
  startMorningMusic(entry, document.getElementById('music-slot')); // not awaited; it may wait for "Speaker or phone?"
}

async function setupCheckin() {
  const slot = document.getElementById('checkin-slot');
  let entry;
  try {
    entry = await getTodayCheckin({ refresh: true });
  } catch (err) {
    console.error('Check-in status not loaded', err);
    slot.innerHTML = `<div class="card muted">Could not load this morning's check-in.
      <button class="link-btn" id="checkin-retry">Try again</button></div>`;
    slot.querySelector('#checkin-retry').addEventListener('click', setupCheckin);
    return;
  }
  if (!document.contains(slot)) return; // moved away from Home meanwhile
  renderHubBar('home');
  if (entry) {
    slot.innerHTML = '';
    // Safety net in case the phrase was not picked when the check-in was saved.
    try { await pickDailyPhrase(entry.metrics); } catch { /* shown as empty */ }
    showPhrase();
    if (calmOn) revealCalm();
    else renderQuietLines(document.getElementById('quiet-lines'));
    renderWeeklyCard(document.getElementById('weekly-slot'), { showMoney: !isWall() });
    maybeReconnectPrompt(document.getElementById('music-slot'), todayKey());
    return;
  }
  await renderCheckinForm(slot, {
    title: 'Morning check-in',
    onSaved: async (saved) => {
      slot.innerHTML = '';
      renderHubBar('home');
      window.dispatchEvent(new CustomEvent('sf:checkin-done'));
      await afterCheckin(saved);
      showPhrase();
      if (calmOn) revealCalm();
      else renderQuietLines(document.getElementById('quiet-lines'));
      renderWeeklyCard(document.getElementById('weekly-slot'), { showMoney: !isWall() });
    },
  });
}

function renderHubBar(activeId) {
  const locked = hubsLocked();
  const btn = (id, title, icon, href) => `
    <a class="hub-btn${activeId === id ? ' active' : ''}${locked && id !== 'home' ? ' locked' : ''}"
       href="${href}" aria-label="${title}" title="${title}"${activeId === id ? ' aria-current="page"' : ''}>
      ${icons[icon] || ''}<span class="sr-only">${title}</span>
    </a>`;
  hubbar.innerHTML =
    btn('home', 'Home', 'home', '#/') +
    // The Money hub does not exist on a wall display (Scott, 16/11/2026).
    // Phone bar: Exercise in place of Tools; Tools opens from Home cards (Scott, 05/12/2026).
    // The wall display keeps Tools and has no Exercise.
    hubs.filter((h) => !h.hidden && !(isWall() && h.id === 'money') && h.id !== (isWall() ? 'exercise' : 'plan')).map((h) => btn(h.id, h.title, h.icon, `#/hub/${h.id}`)).join('');
}

async function renderCalmHome() {
  calmOn = true;
  gridCtl = null;
  resetCalm();
  view.innerHTML = calmHomeHtml();
  startLiveDot();
  startBackground();
  setupCheckin();
}

async function renderHome() {
  if (useCalm()) {
    renderCalmHome();
    // Picks up a Home style chosen on another device; redraws once if it changed.
    syncHomeStyle().then((changed) => { if (changed && !location.hash.startsWith('#/hub/')) renderHome(); });
    return;
  }
  calmOn = false;
  const now = new Date();
  view.innerHTML = `
    <section class="home">
      <header class="home-head">
        <div>
          ${liveDotHtml()}
          ${isWall() ? '<p class="wall-clock" id="wall-clock" aria-live="off"></p>' : ''}
          <h1 class="greeting">${greeting(now)}, ${CONFIG.ownerName}</h1>
          <p class="today">${friendlyDate(now)}</p>
          <p class="phrase" id="phrase-slot"></p>
        </div>
        ${isWall() ? '' : '<a class="pill-btn" href="#/hub/plan">Tools</a>'}
        <button class="pill-btn" id="edit-btn" aria-pressed="false">Edit</button>
      </header>
      <p class="edit-hint" id="edit-hint" hidden>Press and hold a tile to move it, or hold a blue edge to resize. Changes save automatically.</p>
      <div id="checkin-slot"></div>
      <div id="music-slot"></div>
      <div id="timer-slot"></div>
      <div id="grid-slot"></div>
      <div id="quiet-lines"></div>
      <div id="weekly-slot"></div>
    </section>`;
  startLiveDot();
  startBackground();
  tickClock();
  renderTimerLine(document.getElementById('timer-slot'));

  setupCheckin();
  gridCtl = await mountGrid(document.getElementById('grid-slot'));

  const editBtn = document.getElementById('edit-btn');
  let editing = false;
  editBtn.addEventListener('click', () => {
    editing = !editing;
    gridCtl.setEditing(editing);
    editBtn.textContent = editing ? 'Done' : 'Edit';
    editBtn.setAttribute('aria-pressed', String(editing));
    editBtn.classList.toggle('active', editing);
    document.getElementById('edit-hint').hidden = !editing;
  });
}

async function renderHub(id) {
  const entry = hubs.find((h) => h.id === id);
  if (!entry || (isWall() && (id === 'money' || id === 'exercise'))) { location.hash = '#/'; return; }
  gridCtl = null;
  calmOn = false;
  view.innerHTML = useCalmPage(id) ? `
    <section class="hub calm-page" data-hub="${id}">
      <header class="hub-head calm-page-head">
        <h1>${entry.title}</h1>
        <p class="calm-page-sub">${CALM_SUB[id] || friendlyDate(new Date())}</p>
      </header>
      <div class="hub-body"></div>
    </section>` : `
    <section class="hub">
      <header class="hub-head">
        <a class="icon-btn" href="#/" aria-label="Back to Home">${icons.back}</a>
        <h1>${entry.title}</h1>
      </header>
      <div class="hub-body"></div>
    </section>`;
  const body = view.querySelector('.hub-body');
  if (hubsLocked()) {
    body.innerHTML = `<div class="card muted">${icons.lock} Complete this morning's check-in to open ${entry.title}.</div>`;
    return;
  }
  // Wall display: Money, Settings (and Wellbeing if chosen) need the hub PIN.
  if (!isUnlocked(id) && await needsPin(id)) {
    await renderPinGate(body, id, entry.title, () => renderHub(id));
    return;
  }
  try {
    const mod = await import(new URL(entry.path, document.baseURI).href);
    await mod.default.render(body);
  } catch (err) {
    console.error(`Hub "${id}" failed to load`, err);
    body.innerHTML = '<p class="muted">This hub could not load right now.</p>';
  }
}

async function route() {
  const hash = location.hash || '#/';
  const match = hash.match(/^#\/hub\/([\w-]+)/);
  noteRoute(match ? match[1] : 'home'); // leaving an unlocked hub locks it again
  if (match) {
    try { await getTodayCheckin(); } catch { /* treated as locked */ }
  }
  renderHubBar(match ? match[1] : 'home');
  window.scrollTo(0, 0);
  if (match) await renderHub(match[1]);
  else await renderHome();
}

// Rebuild Home when the screen crosses the phone/desktop breakpoint,
// so the correct saved layout is used.
let lastDevice = currentDevice();
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const d = currentDevice();
    if (d !== lastDevice) {
      lastDevice = d;
      if (gridCtl || calmOn) renderHome();
    }
  }, 250);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then((reg) => {
      // Check for a new release when the app comes back on screen too (it is
      // often resumed rather than reopened). The new files download quietly
      // and show the next time the app is opened.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch((err) => console.warn('Service worker not registered', err));

  // A new release takes over straight away, but this page still has the old
  // styles loaded, so new screens can appear unstyled (Scott, 26/11/2026: the
  // Calculator keypad). Reload once to pick up the whole release; if something
  // is being typed or a sheet is open, wait until the app is next put away.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  const reloadNow = () => { if (!reloading) { reloading = true; window.location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install, nothing old on screen
    const busy = () => {
      const a = document.activeElement;
      const overlay = document.getElementById('overlay');
      return (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (overlay && !overlay.hidden);
    };
    if (!busy()) { reloadNow(); return; }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') reloadNow();
    });
  });
}

let signedIn = false;

// Calm offline indicator: shows while there is no connection.
function watchConnection() {
  let pill = document.getElementById('offline-pill');
  if (!pill) {
    pill = document.createElement('div');
    pill.id = 'offline-pill';
    pill.setAttribute('role', 'status');
    pill.textContent = 'Offline: showing saved information';
    document.body.appendChild(pill);
  }
  // A check-in kept on this device (offline) shows here until it is sent.
  const update = () => {
    const waiting = checkinsWaiting();
    pill.hidden = navigator.onLine && !waiting;
    pill.textContent = waiting
      ? (navigator.onLine ? 'Check-in waiting to sync' : 'Offline: check-in saved on this phone, waiting to sync')
      : 'Offline: showing saved information';
  };
  // Back online: send any waiting check-in first, then refresh the page's data.
  window.addEventListener('online', async () => {
    update();
    if (!signedIn) return;
    try { await flushCheckins(); } catch { /* stays waiting */ }
    route();
  });
  window.addEventListener('offline', update);
  window.addEventListener('sf:checkin-outbox', update);
  update();
}
watchConnection();
applySavedBackground();

// Returning from Google sign-in (Photos): take the token out of the address first.
captureGoogleReturn();
captureSpotifyReturn();
captureLaunch(); // home screen shortcut or Share to Scott Hub

// Nothing loads until sign-in with MFA is complete.
// Sign out also clears this device's app lock; the next sign-in sets a new PIN.
const signOutAndClear = () => { clearLock(); signOut(); };

requireAuth(view)
  .then(async () => {
    if (isWall()) {
      // Wall display: no app lock (hub PIN protects Money, Settings and optionally Wellbeing).
      startWallMode({ onChange: () => route() });
      setRelockHandler(() => route()); // 2 minutes idle in an unlocked hub
    } else {
      await ensureUnlocked({ onSignOut: signOutAndClear }); // fingerprint or PIN before anything shows
      watchAway({ onSignOut: signOutAndClear });
    }
    signedIn = true;
    if (checkinsWaiting()) { try { await flushCheckins(); } catch { /* stays waiting */ } }
    window.dispatchEvent(new CustomEvent('sf:checkin-outbox')); // pill shows anything still waiting
    startTimers(); // timers on this device keep counting across pages
    startPush({ onTap: launchCheckin }); // check-in reminder: tap handling, clears once checked in
    window.addEventListener('hashchange', route);
    // If the app is left open past midnight, start the new day fresh.
    let openDay = todayKey();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && todayKey() !== openDay) {
        openDay = todayKey();
        route();
      }
    });
    await route();
    handleLaunch(); // waits for today's check-in before acting
  })
  .catch((err) => {
    console.error(err);
    view.innerHTML = '<section class="auth"><div class="card">Sign-in could not start. Please reload the app.</div></section>';
  });
