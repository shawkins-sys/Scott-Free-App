// Wellbeing data: check-ins, phrases and the daily phrase choice.
// Shared by Home (check-in, hub lock, phrase line) and the Wellbeing hub.
import { supabase, currentUserId } from './supabase.js';
import { todayKey } from './date.js';

// Check-in metrics, all on a 1 to 5 scale and stored in checkins.metrics.
// To add a metric later, add one line here. No database change needed.
export const METRICS = [
  { key: 'mood',             label: 'Mood',             low: 'Low',     high: 'Great' },
  { key: 'sleep',            label: 'Sleep quality',    low: 'Poor',    high: 'Great' },
  { key: 'energy',           label: 'Energy',           low: 'Drained', high: 'Energised' },
  { key: 'emotional_stress', label: 'Emotional stress', low: 'Calm',    high: 'Very high', reverse: true },
  { key: 'work_stress',      label: 'Work stress',      low: 'Calm',    high: 'Very high', reverse: true },
  { key: 'physical',         label: 'Physical feeling', low: 'Rough',   high: 'Great' },
];

// Colour level for a rating: 1 = red (hard day) to 5 = green (good day).
// For stress, a high number is a hard day, so its colours are reversed.
export function levelOf(key, n) {
  if (!n) return n;
  const m = METRICS.find((x) => x.key === key);
  return m && m.reverse ? 6 - n : n;
}

export const SEED_PHRASE =
  'Anxiety lives in the future. Depression lives in the past. Find the flow in between.';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Check-ins ----------

// Cached for the current London day so the hub bar can check the lock quickly.
let todayCache = { day: null, entry: undefined };
let pending = null; // one request at a time, shared by every caller

export function getTodayCheckin({ refresh = false } = {}) {
  const day = todayKey();
  if (!refresh && todayCache.day === day && todayCache.entry !== undefined) return Promise.resolve(todayCache.entry);
  if (!pending) pending = fetchTodayCheckin(day).finally(() => { pending = null; });
  return pending;
}

// True when this device saw today's check-in confirmed by the database
// (written only after the database returns it), so the lock can open at once.
export function checkinSavedToday() {
  const saved = readSavedCheckin();
  return !!(saved && saved.day === todayKey());
}

async function fetchTodayCheckin(day) {
  // A check-in saved on this device while offline counts straight away.
  const queued = readOutbox()[day];
  if (queued) {
    flushCheckins();
    todayCache = { day, entry: queued };
    return queued;
  }
  let data;
  try {
    const res = await supabase.from('checkins').select('*').eq('day', day).maybeSingle();
    if (res.error) throw res.error;
    data = res.data;
  } catch (err) {
    // Offline: use today's check-in if this device saw it saved in the database earlier today.
    const saved = readSavedCheckin();
    if (saved && saved.day === day) { todayCache = { day, entry: saved }; return saved; }
    throw err;
  }
  todayCache = { day, entry: data || null };
  rememberCheckin(todayCache.entry);
  return todayCache.entry;
}

// Device copy of today's check-in, written only after the database confirms it.
const SAVED_KEY = 'sf-today-checkin';
function readSavedCheckin() { try { return JSON.parse(localStorage.getItem(SAVED_KEY)); } catch { return null; } }
function rememberCheckin(entry) {
  try { if (entry) localStorage.setItem(SAVED_KEY, JSON.stringify(entry)); else localStorage.removeItem(SAVED_KEY); } catch { /* storage full */ }
}

// True once today's check-in exists. Uses the cache only, so call
// getTodayCheckin() first after a fresh load.
export function checkinDoneToday() {
  return todayCache.day === todayKey() && !!todayCache.entry;
}

export async function getLastCheckin() {
  const { data, error } = await supabase
    .from('checkins').select('*').order('day', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

// ---------- Offline check-ins (Scott, 03/12/2026) ----------
// With no connection the check-in is kept on this device (one per day in
// `sf-checkin-outbox`), the app unlocks at once, and it is sent when the
// connection returns, the app comes back on screen, or the app next opens.
const OUTBOX_KEY = 'sf-checkin-outbox';
function readOutbox() { try { return JSON.parse(localStorage.getItem(OUTBOX_KEY)) || {}; } catch { return {}; } }
function writeOutbox(box) {
  try { if (Object.keys(box).length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(box)); else localStorage.removeItem(OUTBOX_KEY); } catch { /* storage full */ }
  window.dispatchEvent(new CustomEvent('sf:checkin-outbox'));
}
export function checkinsWaiting() { return Object.keys(readOutbox()).length; }

const looksOffline = (err) => !navigator.onLine || /fetch|network|load failed|timed? ?out/i.test(String((err && err.message) || err || ''));

async function sendRow(row) {
  const r = { ...row };
  delete r.pending;
  const send = (x) => supabase.from('checkins').upsert(x, { onConflict: 'user_id,day' }).select().single();
  let { data, error } = await send(r);
  // If the habits column has not been added yet, save without it so the
  // check-in (and the hub lock) never gets stuck.
  if (error && r.habits && /habits/i.test(error.message || '')) {
    delete r.habits;
    ({ data, error } = await send(r));
  }
  if (error) throw error;
  return data;
}

let flushing = null;
// Sends any check-ins kept on this device. Safe to call any time.
export function flushCheckins() {
  if (flushing) return flushing;
  flushing = (async () => {
    const box = readOutbox();
    for (const day of Object.keys(box).sort()) {
      if (!navigator.onLine) break;
      try {
        const data = await sendRow(box[day]);
        const now = readOutbox();
        delete now[day];
        writeOutbox(now);
        if (day === todayKey()) { todayCache = { day, entry: data }; rememberCheckin(data); }
      } catch (err) {
        console.warn('Check-in not sent yet', err);
        break; // try again later; order is kept
      }
    }
  })().finally(() => { flushing = null; });
  return flushing;
}

// `day` defaults to today; earlier days are for filling in a missed day.
export async function saveCheckin({ metrics, hours_slept, exercised, note, habits, day = todayKey(), late = false }) {
  const user_id = await currentUserId();
  const row = { user_id, day, metrics, hours_slept, exercised, note: note || null };
  if (habits) row.habits = habits;
  if (late) row.metrics = { ...metrics, late: 1 };
  let data;
  try {
    data = await sendRow(row);
  } catch (err) {
    if (!looksOffline(err)) throw err;
    const box = readOutbox();
    box[day] = row;
    writeOutbox(box);
    data = { ...row, pending: true };
  }
  if (day === todayKey()) {
    todayCache = { day, entry: data };
    rememberCheckin(data);
  }
  return data;
}

window.addEventListener('online', () => { flushCheckins(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushCheckins(); });

// Tough day: mood 1 or 2, or emotional or work stress 4 or 5.
export function isToughDay(metrics = {}) {
  return (metrics.mood && metrics.mood <= 2)
    || metrics.emotional_stress >= 4
    || metrics.work_stress >= 4;
}

// ---------- Phrases ----------

export async function listPhrases() {
  const { data, error } = await supabase
    .from('phrases').select('*').order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

// Adds the seed phrase once, the first time the phrase list is empty.
export async function ensureSeedPhrase(phrases) {
  if (phrases.length) return phrases;
  const settings = await getSettings();
  if (settings.phraseSeeded) return phrases;
  const { data, error } = await supabase
    .from('phrases').insert({ text: SEED_PHRASE }).select().single();
  if (error) throw error;
  await updateSettings({ phraseSeeded: true });
  return [data];
}

export async function addPhrase(text, tough_days = false) {
  const { error } = await supabase.from('phrases').insert({ text, tough_days });
  if (error) throw error;
}

export async function updatePhrase(id, fields) {
  const { error } = await supabase.from('phrases').update(fields).eq('id', id);
  if (error) throw error;
}

export async function deletePhrase(id) {
  const { error } = await supabase.from('phrases').delete().eq('id', id);
  if (error) throw error;
}

// Only one phrase can be pinned at a time. Pinning one unpins the rest.
export async function setPinned(id, pinned) {
  if (pinned) {
    const { error } = await supabase.from('phrases').update({ pinned: false }).eq('pinned', true);
    if (error) throw error;
  }
  await updatePhrase(id, { pinned });
}

// ---------- Settings (settings.data jsonb) ----------

export async function getSettings() {
  const { data, error } = await supabase.from('settings').select('data').maybeSingle();
  if (error) throw error;
  return (data && data.data) || {};
}

// Merges the given keys into settings.data.
export async function updateSettings(patch) {
  const current = await getSettings();
  const user_id = await currentUserId();
  const { error } = await supabase.from('settings').upsert(
    { user_id, data: { ...current, ...patch }, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' });
  if (error) throw error;
}

// ---------- Daily phrase ----------

// Chooses today's phrase once, when the check-in is first saved.
// Order: pinned phrase, then a tough days phrase if today is a tough day,
// then a random normal phrase (not the same as yesterday's where possible).
// The choice is saved in settings so it stays the same all day.
export async function pickDailyPhrase(metrics) {
  const day = todayKey();
  const settings = await getSettings();
  if (settings.dailyPhrase && settings.dailyPhrase.day === day) return;

  const phrases = await ensureSeedPhrase(await listPhrases());
  if (!phrases.length) return;
  const tough = phrases.filter((p) => p.tough_days);
  const normal = phrases.filter((p) => !p.tough_days);
  let pool = isToughDay(metrics) && tough.length ? tough : (normal.length ? normal : phrases);

  const prevId = settings.dailyPhrase && settings.dailyPhrase.id;
  if (pool.length > 1) pool = pool.filter((p) => p.id !== prevId);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  await updateSettings({ dailyPhrase: { day, id: pick.id } });
}

// Text for the line under the greeting, or '' before the check-in is done.
// A pinned phrase always wins once the check-in is done.
export async function getDisplayPhrase() {
  if (!checkinDoneToday()) return '';
  const phrases = await listPhrases();
  const pinned = phrases.find((p) => p.pinned);
  if (pinned) return pinned.text;
  const settings = await getSettings();
  const choice = settings.dailyPhrase;
  if (!choice || choice.day !== todayKey()) return '';
  const p = phrases.find((x) => x.id === choice.id);
  return p ? p.text : '';
}

// Check-ins between two London day keys (inclusive start, exclusive end).
export async function listCheckins(from, to) {
  const { data, error } = await supabase.from('checkins').select('*')
    .gte('day', from).lt('day', to).order('day');
  if (error) throw error;
  return data || [];
}
