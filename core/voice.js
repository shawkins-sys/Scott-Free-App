// Spoken guidance for Box breathing and the meditations (Scott, 03/12/2026).
// Uses the phone's own speech voice (Web Speech API): free, offline, no setup.
// A British female voice is preferred; Android does not say which voices are
// female, so a likely one is picked and Settings, Breathing lets Scott choose.
// Designed so recorded clips can replace it later: callers only use speak(),
// stopSpeaking(), voiceOn() and setVoiceOn().
//
// On or off is remembered on this phone (`sf-voice`, default on); the chosen
// voice too (`sf-voice-name`), as voices differ between devices.

const ON_KEY = 'sf-voice';
const NAME_KEY = 'sf-voice-name';
const RATE = 0.86;  // a little slower than normal speech
const PITCH = 0.95; // a touch lower, softer

const synth = () => ('speechSynthesis' in window ? window.speechSynthesis : null);
export const voiceSupported = () => !!synth() && 'SpeechSynthesisUtterance' in window;

export function voiceOn() {
  try { return localStorage.getItem(ON_KEY) !== 'off'; } catch { return true; }
}
export function setVoiceOn(on) {
  try { localStorage.setItem(ON_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (!on) stopSpeaking();
}

// Voices load late on Android; wait briefly for the list.
function loadVoices() {
  const s = synth();
  if (!s) return Promise.resolve([]);
  const now = s.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(s.getVoices());
    s.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

const isBritish = (v) => /^en[-_]GB/i.test(v.lang) || /united kingdom|\bUK\b|british/i.test(v.name);
// Names that usually mean a female voice on Android, Chrome, Windows and Apple.
const FEMALE = /female|woman|libby|sonia|maisie|hazel|susan|serena|kate|stephanie|martha|amy|emma|fiona|-gba-|-gbc-|-gbg-|gb-x-gba|gb-x-gbc|gb-x-gbg/i;
const MALE = /\bmale\b|daniel|george|ryan|thomas|arthur|oliver|-gbb-|-gbd-|gb-x-gbb|gb-x-gbd|-rjs-|gb-x-rjs/i;

// British voices, best first (likely female, then on-device, then the rest).
export async function britishVoices() {
  const all = (await loadVoices()).filter(isBritish);
  const score = (v) => (FEMALE.test(v.name) || FEMALE.test(v.voiceURI) ? 4 : 0)
    - (MALE.test(v.name) || MALE.test(v.voiceURI) ? 4 : 0)
    + (v.localService ? 1 : 0);
  return all.sort((a, b) => score(b) - score(a));
}

export function chosenVoiceName() { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
export function setChosenVoice(name) { try { if (name) localStorage.setItem(NAME_KEY, name); else localStorage.removeItem(NAME_KEY); } catch { /* ignore */ } }

let cached = null;
async function pickVoice() {
  const list = await britishVoices();
  const name = chosenVoiceName();
  cached = list.find((v) => v.name === name) || list[0] || null;
  return cached;
}

let timer = 0;
// Says the text (after `delay` ms, so it does not talk over the bowl).
// Anything already being said is stopped first. `force` speaks even when the
// voice is switched off (Settings preview).
export async function speak(text, { delay = 0, force = false } = {}) {
  const s = synth();
  if (!s || !text || (!force && !voiceOn())) return;
  clearTimeout(timer);
  s.cancel();
  const voice = cached || await pickVoice();
  timer = setTimeout(() => {
    if (!force && !voiceOn()) return;
    const u = new SpeechSynthesisUtterance(text);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
    u.rate = RATE;
    u.pitch = PITCH;
    u.volume = 1;
    s.speak(u);
  }, delay);
}

export function stopSpeaking() {
  clearTimeout(timer);
  const s = synth();
  if (s) s.cancel();
}

// Forget the picked voice so a change in Settings applies straight away.
export function resetVoice() { cached = null; }

// Small speaker button for the exercise screens. Returns the element.
const ICON_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

export function speakerButton(onChange) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'voice-btn';
  const draw = () => {
    const on = voiceOn();
    btn.innerHTML = on ? ICON_ON : ICON_OFF;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Voice on. Tap to mute' : 'Voice off. Tap to turn on');
    btn.classList.toggle('off', !on);
  };
  btn.addEventListener('click', () => {
    setVoiceOn(!voiceOn());
    draw();
    if (onChange) onChange(voiceOn());
  });
  draw();
  if (!voiceSupported()) btn.hidden = true;
  return btn;
}
