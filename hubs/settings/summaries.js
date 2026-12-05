// Settings list: one short line under each entry showing its current value
// (Scott, 05/12/2026). Filled in after the list is drawn, so the page never
// waits on them. Anything that cannot be read keeps its plain description.
import { getSettings, listPhrases } from '../../core/wellbeing.js';
import { reminderFrom, reminderOnHere, pushSupport } from '../../core/push.js';
import { DEFAULT_HABITS } from '../../core/habits.js';
import { cachedPresets, presetName } from '../../core/timers.js';
import { SECTIONS as MORNING_SECTIONS, showFrom } from '../../core/morning.js';
import { awayMins } from '../../core/applock.js';
import { voiceOn, voiceSupported } from '../../core/voice.js';
import { homeStyle, HOME_STYLES } from '../../core/calm.js';
import { getBackgroundPref, SCENES } from '../../core/background.js';
import { isWall, isPhoneDevice } from '../../core/device.js';

const onOff = (b) => (b ? 'on' : 'off');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// One settings read shared by every line.
async function lines() {
  const d = await getSettings().catch(() => ({}));
  const out = {};

  const r = reminderFrom(d);
  const support = pushSupport();
  if (support === 'blocked') out.reminder = 'Blocked on this phone';
  else if (support === 'ok') {
    // Never let the push check hold up the other lines.
    const on = await Promise.race([reminderOnHere().catch(() => null), new Promise((r) => setTimeout(() => r(null), 1500))]);
    if (on !== null) out.reminder = on ? `On at ${r.time}${r.nudgeOn ? `, nudge ${r.nudge}` : ''}` : 'Off on this phone';
  }

  const habits = Array.isArray(d.habits) ? d.habits : DEFAULT_HABITS;
  out.habits = plural(habits.length, 'question', 'questions');

  const phrases = await listPhrases().catch(() => null);
  if (phrases) out.phrases = plural(phrases.length, 'line', 'lines');

  const show = showFrom(d.morning || null);
  const shown = MORNING_SECTIONS.filter(([id]) => show[id]).length;
  out.morning = `${shown} of ${MORNING_SECTIONS.length} sections, plus music`;

  const b = { vibrate: true, chime: true, ...(d.breathing || {}) };
  out.sounds = cap([voiceSupported() ? `voice ${onOff(voiceOn())}` : null, `bowls ${onOff(b.chime)}`, `vibration ${onOff(b.vibrate)}`]
    .filter(Boolean).join(', '));

  out.timers = cachedPresets().map(presetName).join(', ');

  const pref = getBackgroundPref();
  const bg = pref === 'rotate' ? 'background rotates daily' : `${(SCENES.find((s) => s.id === pref) || { label: pref }).label} background`;
  const style = (HOME_STYLES.find(([id]) => id === homeStyle()) || [null, 'Calm'])[1];
  out.look = isPhoneDevice() && !isWall() ? `${style} Home, ${bg}` : cap(bg);

  const m = awayMins();
  out.lock = `Locks after ${m >= 60 ? plural(m / 60, 'hour', 'hours') : plural(m, 'minute', 'minutes')} away`;

  out.wall = d.hubPin && d.hubPin.hash ? 'Hub PIN set' : 'Hub PIN not set yet';

  return out;
}

// Fills each [data-sum="<id>"] element in root with its line.
export async function fillSummaries(root) {
  try {
    const out = await lines();
    root.querySelectorAll('[data-sum]').forEach((el) => { const t = out[el.dataset.sum]; if (t) el.textContent = t; });
  } catch (err) { console.error('Settings summaries failed', err); }
}

// Small footer: running version and credits.
export async function fillAbout(el) {
  let version = '';
  try {
    const keys = await caches.keys();
    const nums = keys.map((k) => (k.match(/^sf-v(\d+)-shell$/) || [])[1]).filter(Boolean).map(Number);
    if (nums.length) version = `sf-v${Math.max(...nums)}`;
  } catch { /* no caches here */ }
  el.innerHTML = `Scott Hub${version ? ` ${version}` : ''}<br>Voice by ElevenLabs (elevenlabs.io)`;
}
