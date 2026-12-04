// Daily check-in reminder: phone notifications (Scott, 03/12/2026).
// - On or off per phone: a row in push_subscriptions while it is on.
// - Times are saved to the account in settings.data.reminder.
// - Permission is asked only when the reminder is switched on, never on load.
// - Phone only, never the wall display.
// - Tapping a reminder opens the check-in and records "opened" for today
//   (settings.data.reminderOpened), so the 10:00 nudge is not sent.
import { supabase } from './supabase.js';
import { CONFIG } from '../config.js';
import { getSettings, updateSettings } from './wellbeing.js';
import { todayKey } from './date.js';
import { deviceId, isWall, isPhoneDevice } from './device.js';

export const TAG = 'checkin';
export const REMINDER_DEFAULTS = { time: '08:00', nudgeOn: true, nudge: '10:00' };
const OPENED_KEY = 'sf-reminder-opened';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function reminderFrom(data) {
  const r = (data && data.reminder) || {};
  return {
    time: HHMM.test(r.time) ? r.time : REMINDER_DEFAULTS.time,
    nudgeOn: r.nudgeOn !== false,
    nudge: HHMM.test(r.nudge) ? r.nudge : REMINDER_DEFAULTS.nudge,
  };
}
export async function getReminder() { return reminderFrom(await getSettings()); }
export async function saveReminder(patch) {
  const next = { ...(await getReminder()), ...patch };
  await updateSettings({ reminder: next });
  return next;
}

// What this phone can do: 'unsupported' | 'wall' | 'nokey' | 'blocked' | 'ok'.
export function pushSupport() {
  if (isWall() || !isPhoneDevice()) return 'wall';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!CONFIG.vapidPublicKey) return 'nokey';
  if (Notification.permission === 'denied') return 'blocked';
  return 'ok';
}

function keyBytes(b64u) {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64u.length / 4) * 4, '=');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function sameKey(buf, bytes) {
  if (!buf) return true; // browser does not say: keep the subscription
  const a = new Uint8Array(buf);
  return a.length === bytes.length && a.every((x, i) => x === bytes[i]);
}

async function currentSub() {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

// True when this phone has a subscription saved.
export async function reminderOnHere() {
  if (pushSupport() !== 'ok') return false;
  try {
    const sub = await currentSub();
    return !!sub && sameKey(sub.options && sub.options.applicationServerKey, keyBytes(CONFIG.vapidPublicKey));
  } catch { return false; }
}

// Switch on: ask permission (needs the tap), subscribe, save the row.
// Returns 'ok' | 'blocked' | 'denied' | 'error'.
export async function turnOn() {
  const support = pushSupport();
  if (support !== 'ok') return support === 'blocked' ? 'blocked' : 'error';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'blocked' : 'denied';
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    // Signed up with an older key (keys replaced): sign up again with the current one.
    if (sub && !sameKey(sub.options && sub.options.applicationServerKey, keyBytes(CONFIG.vapidPublicKey))) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
      sub = null;
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(CONFIG.vapidPublicKey) });
    const j = sub.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert(
      { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device_id: deviceId() },
      { onConflict: 'endpoint' });
    if (error) throw error;
    return 'ok';
  } catch (err) {
    console.error(err);
    return 'error';
  }
}

// Switch off: remove the row first (needs the session), then unsubscribe.
export async function turnOff() {
  try {
    const sub = await currentSub();
    if (!sub) return true;
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
    return true;
  } catch (err) {
    console.error(err);
    return false;
  }
}

// Used on sign out so a signed-out phone gets no reminders. Never blocks sign out.
export async function forgetPush() {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
  try { await Promise.race([turnOff(), new Promise((r) => setTimeout(r, 3000))]); } catch { /* ignore */ }
}

// Sends a test notification to this phone. Returns the function's result.
export async function sendTest() {
  const sub = await currentSub();
  if (!sub) return 'nosub';
  const { data, error } = await supabase.functions.invoke('push', { body: { action: 'test', endpoint: sub.endpoint } });
  if (error) { console.error(error); return 'error'; }
  return data && data.result;
}

// Removes a reminder still showing (after the check-in is done).
async function clearShown() {
  try {
    const reg = await navigator.serviceWorker.ready;
    (await reg.getNotifications({ tag: TAG })).forEach((n) => n.close());
  } catch { /* not supported */ }
}

// Records that today's reminder was tapped, so no nudge follows.
async function recordOpened() {
  let day = null;
  try { day = sessionStorage.getItem(OPENED_KEY); sessionStorage.removeItem(OPENED_KEY); } catch { /* ignore */ }
  if (day !== todayKey()) return;
  try { await updateSettings({ reminderOpened: day }); } catch (err) { console.error(err); }
}

export function noteReminderTap() {
  try { sessionStorage.setItem(OPENED_KEY, todayKey()); } catch { /* ignore */ }
}

// A tap while the app is open (message from sw.js). Noted straight away, so it
// still counts if the lock screen is showing; acted on once signed in.
let started = false;
let tapHandler = null;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== 'reminder-tap') return;
    noteReminderTap();
    if (!started) return;
    recordOpened();
    if (tapHandler) tapHandler();
  });
}

// After sign-in and unlock.
// onTap runs when a reminder is tapped while the app is already open.
export function startPush({ onTap } = {}) {
  if (!('serviceWorker' in navigator) || started) return;
  started = true;
  tapHandler = onTap || null;
  // Tapped while the lock screen showed: queue the check-in for handleLaunch().
  try {
    if (sessionStorage.getItem(OPENED_KEY) && !sessionStorage.getItem('sf-launch')) {
      sessionStorage.setItem('sf-launch', JSON.stringify({ checkin: true }));
    }
  } catch { /* ignore */ }
  recordOpened();
  window.addEventListener('sf:checkin-done', clearShown);
}
