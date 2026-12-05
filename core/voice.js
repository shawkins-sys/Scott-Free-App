// Spoken guidance for Box breathing, the meditations and the exercises.
// Recorded voice (Scott, 05/12/2026): lines with a recorded clip in
// assets/voice/ (ElevenLabs, a calm British female voice) play the clip; any
// other line (a move added or renamed later, until it is recorded) uses the phone's own
// speech voice (Web Speech API). Callers only use speak(), stopSpeaking(),
// voiceOn() and setVoiceOn(); a line is matched to its clip by its words.
// Script and file names: claude/VOICE-CLIPS.md in the claude.ai Project.
//
// On or off is remembered on this phone (`sf-voice`, default on).

const ON_KEY = 'sf-voice';
const NAME_KEY = 'sf-voice-name';
const RATE = 0.86;  // a little slower than normal speech
const PITCH = 0.95; // a touch lower, softer

const synth = () => ('speechSynthesis' in window ? window.speechSynthesis : null);
const ttsSupported = () => !!synth() && 'SpeechSynthesisUtterance' in window;
export const voiceSupported = () => ttsSupported() || 'AudioContext' in window || 'webkitAudioContext' in window;

// Recorded clips: file name and the words spoken (as in claude/VOICE-CLIPS.md).
const CLIP_DIR = './assets/voice/';
const CLIP_LINES = [
  ['senses-01', 'Get settled. Wherever you are, pause. Take one slow breath in and out.'],
  ['senses-02', 'Five things you can see. Look around slowly. Name each one in your head.'],
  ['senses-03', 'Four things you can feel. Your feet on the floor, the seat under you, the air on your skin.'],
  ['senses-04', 'Three things you can hear. Near or far. Let each sound come and go.'],
  ['senses-05', 'Two things you can smell. If nothing comes, think of two smells you like.'],
  ['senses-06', 'One thing you can taste. Or one thing you are grateful for today.'],
  ['senses-07', 'Back to now. One more slow breath. Notice how you feel.'],
  ['bodyscan-01', 'Get comfortable. Sit or lie down. Let your eyes close or soften.'],
  ['bodyscan-02', 'Your breath. Notice your breathing. No need to change it.'],
  ['bodyscan-03', 'Feet and toes. Notice any warmth, pressure or tingling. Let them soften.'],
  ['bodyscan-04', 'Legs. Calves, knees, thighs. Let them feel heavy.'],
  ['bodyscan-05', 'Hips and lower back. Notice where you are supported. Let go a little more.'],
  ['bodyscan-06', 'Stomach and chest. Feel them rise and fall with each breath.'],
  ['bodyscan-07', 'Hands and arms. Fingers, palms, wrists, up to the elbows and shoulders.'],
  ['bodyscan-08', 'Shoulders and neck. Let your shoulders drop away from your ears.'],
  ['bodyscan-09', 'Face and jaw. Unclench your jaw. Soften your forehead and eyes.'],
  ['bodyscan-10', 'Whole body. Feel your whole body at once, breathing and at rest.'],
  ['muscle-01', 'Get comfortable. Sit or lie down. Breathe slowly. Tense gently, never to the point of pain.'],
  ['muscle-02', 'Hands. Tense. Make tight fists. Hold it.'],
  ['muscle-03', 'Hands. Release. Let go all at once. Notice the difference.'],
  ['muscle-04', 'Arms. Tense. Bend your elbows and tighten your upper arms. Hold it.'],
  ['muscle-05', 'Arms. Release. Let go all at once. Notice the difference.'],
  ['muscle-06', 'Shoulders. Tense. Lift your shoulders up towards your ears. Hold it.'],
  ['muscle-07', 'Shoulders. Release. Let go all at once. Notice the difference.'],
  ['muscle-08', 'Face. Tense. Scrunch your eyes and press your lips together. Hold it.'],
  ['muscle-09', 'Face. Release. Let go all at once. Notice the difference.'],
  ['muscle-10', 'Stomach. Tense. Pull your stomach in tight. Hold it.'],
  ['muscle-11', 'Stomach. Release. Let go all at once. Notice the difference.'],
  ['muscle-12', 'Legs. Tense. Press your knees together and tighten your thighs. Hold it.'],
  ['muscle-13', 'Legs. Release. Let go all at once. Notice the difference.'],
  ['muscle-14', 'Feet. Tense. Curl your toes down. Hold it.'],
  ['muscle-15', 'Feet. Release. Let go all at once. Notice the difference.'],
  ['muscle-16', 'Whole body. Let your whole body feel loose and heavy. Breathe slowly.'],
  ['end-meditation', 'Well done. Take a moment before you carry on.'],
  ['breathe-in', 'Breathe in.'],
  ['breathe-hold', 'Hold.'],
  ['breathe-out', 'Breathe out.'],
  ['end-breathing', 'Well done.'],
  ['preview', 'Get comfortable. Let your shoulders drop, and breathe slowly.'],
  // Exercise (Part 2), batch 5
  ['ex-shoulder-rolls-and-arm-circles', "Shoulder rolls and arm circles. Roll your shoulders back a few times, then make slow, big circles with your arms."],
  ['ex-cat-cow', "Cat-cow. On hands and knees. Round your back up, then let it dip as you lift your head."],
  ['ex-incline-press-ups', "Incline press-ups. Hands on a worktop or bed edge. Lower your chest slowly, then push back up."],
  ['ex-knee-press-ups', "Knee press-ups. Knees down, body straight from knees to head. Lower slowly, push back up."],
  ['ex-press-ups', "Press-ups. Body straight, hands under your shoulders. Lower slowly, push back up."],
  ['ex-pike-hold', "Pike hold. Hips high, arms straight. Push the floor away and breathe."],
  ['ex-partial-pike-press-ups', "Partial pike press-ups. Hips high. Bend your elbows a little to lower your head, then press up."],
  ['ex-pike-press-ups', "Pike press-ups. Hips high. Lower your head towards the floor, then press back up."],
  ['ex-plank-shoulder-taps', "Plank shoulder taps. High plank. Tap the opposite shoulder, keeping your hips still."],
  ['ex-tricep-dips-knees-bent', "Tricep dips, knees bent. Hands on a chair or bed edge, knees bent. Lower slowly, then push up."],
  // Exercise (Part 2), batch 6
  ['ex-tricep-dips-legs-straight', "Tricep dips, legs straight. Hands on a chair or bed edge, legs straight. Lower slowly, then push up."],
  ['ex-slow-tricep-dips', "Slow tricep dips. Legs straight. Lower for a count of three, then push up."],
  ['ex-behind-back-chest-opener', "Behind-back chest opener. Stand tall and clasp your hands behind you. Squeeze your shoulder blades together and gently lift your arms."],
  ['ex-all-fours-reach-to-the-ceiling', "All-fours reach to the ceiling. On hands and knees. Reach one arm up to the ceiling, turning your chest and head to follow it, then bring it back down. First side."],
  ['ex-childs-pose', "Child's pose. Knees wide, sit back on your heels, arms long. Breathe slowly."],
  ['ex-neck-and-shoulder-rolls', "Neck and shoulder rolls. Slowly roll your head from side to side, then roll your shoulders back."],
  ['ex-kneeling-superman', "Kneeling superman. On hands and knees. Reach one arm forward and the opposite leg back, keeping your back flat, then bring them in. First side."],
  ['ex-y-t-w-raises', "Y-T-W raises. Lie face down. Lift your arms into a Y, then a T, then a W. Squeeze your shoulder blades."],
  ['ex-y-t-w-raises-with-a-hold', "Y-T-W raises with a hold. Face down. Y, T, then W, holding each at the top for two seconds."],
  ['ex-y-t-w-raises-long-hold', "Y-T-W raises, long hold. Face down. Y, T, then W, holding each at the top for three seconds."],
  // Exercise (Part 2), batch 7
  ['ex-superman-hold', "Superman hold. Lie face down. Lift your arms, chest and legs a little, and hold."],
  ['ex-superman-with-arm-pulses', "Superman with arm pulses. Hold the superman and pulse your arms in small lifts."],
  ['ex-long-superman-hold', "Long superman hold. Lift your arms, chest and legs, and hold for the full 40 seconds."],
  ['ex-prone-chest-lift', "Prone chest lift. Lie face down, forearms on the mat in front of you. Lift your chest a little and squeeze your shoulder blades back, then lower slowly."],
  ['ex-plank', "Plank. Forearms down, body straight, tummy tight. Breathe steadily."],
  ['ex-plank-50-seconds', "Plank, 50 seconds. Forearms down, body straight, tummy tight. Breathe steadily."],
  ['ex-plank-60-seconds', "Plank, 60 seconds. Forearms down, body straight, tummy tight. Breathe steadily."],
  ['ex-cobra-stretch', "Cobra stretch. Lie face down, hands under your shoulders. Gently press your chest up, hips stay down."],
  ['ex-cross-body-shoulder-stretch', "Cross-body shoulder stretch. Bring one arm across your chest and hold it gently with the other. First side."],
  // Exercise (Part 2), batch 8
  ['ex-next-shoulder-rolls-and-arm-circles', "Rest. Next, Shoulder rolls and arm circles."],
  ['ex-next-cat-cow', "Rest. Next, Cat-cow."],
  ['ex-next-incline-press-ups', "Rest. Next, Incline press-ups."],
  ['ex-next-knee-press-ups', "Rest. Next, Knee press-ups."],
  ['ex-next-press-ups', "Rest. Next, Press-ups."],
  ['ex-next-pike-hold', "Rest. Next, Pike hold."],
  ['ex-next-partial-pike-press-ups', "Rest. Next, Partial pike press-ups."],
  ['ex-next-pike-press-ups', "Rest. Next, Pike press-ups."],
  ['ex-next-plank-shoulder-taps', "Rest. Next, Plank shoulder taps."],
  ['ex-next-tricep-dips-knees-bent', "Rest. Next, Tricep dips, knees bent."],
  ['ex-next-tricep-dips-legs-straight', "Rest. Next, Tricep dips, legs straight."],
  ['ex-next-slow-tricep-dips', "Rest. Next, Slow tricep dips."],
  ['ex-next-behind-back-chest-opener', "Rest. Next, Behind-back chest opener."],
  ['ex-next-all-fours-reach-to-the-ceiling', "Rest. Next, All-fours reach to the ceiling."],
  ['ex-next-childs-pose', "Rest. Next, Child's pose."],
  // Exercise (Part 2), batch 9
  ['ex-next-neck-and-shoulder-rolls', "Rest. Next, Neck and shoulder rolls."],
  ['ex-next-kneeling-superman', "Rest. Next, Kneeling superman."],
  ['ex-next-y-t-w-raises', "Rest. Next, Y-T-W raises."],
  ['ex-next-y-t-w-raises-with-a-hold', "Rest. Next, Y-T-W raises with a hold."],
  ['ex-next-y-t-w-raises-long-hold', "Rest. Next, Y-T-W raises, long hold."],
  ['ex-next-superman-hold', "Rest. Next, Superman hold."],
  ['ex-next-superman-with-arm-pulses', "Rest. Next, Superman with arm pulses."],
  ['ex-next-long-superman-hold', "Rest. Next, Long superman hold."],
  ['ex-next-prone-chest-lift', "Rest. Next, Prone chest lift."],
  ['ex-next-plank', "Rest. Next, Plank."],
  ['ex-next-plank-50-seconds', "Rest. Next, Plank, 50 seconds."],
  ['ex-next-plank-60-seconds', "Rest. Next, Plank, 60 seconds."],
  ['ex-next-cobra-stretch', "Rest. Next, Cobra stretch."],
  ['ex-next-cross-body-shoulder-stretch', "Rest. Next, Cross-body shoulder stretch."],
  // Exercise (Part 2), batch 10
  ['ex-switch-sides', "Switch sides."],
  ['ex-set-2', "Set 2. Go."],
  ['ex-set-3', "Set 3. Go."],
  ['ex-set-4', "Set 4. Go."],
  ['ex-set-5', "Set 5. Go."],
  ['ex-set-6', "Set 6. Go."],
  ['ex-set-7', "Set 7. Go."],
  ['ex-set-8', "Set 8. Go."],
  ['ex-rest', "Rest."],
  ['ex-rest-more', "Rest. Next set coming up."],
  ['ex-end-session', "Well done. Session complete."],
  // Sleep wind-down, One-minute reset and exercise timing cues (batch 11)
  ['sleep-01', "Settle in. Lie down if you can, and let your body feel heavy."],
  ['sleep-02', "Breathe in slowly through your nose, and let a long breath out. Let each out-breath be a little longer."],
  ['sleep-03', "Think of one thing from today that went well. Let it stay with you for a moment."],
  ['sleep-04', "Now let the rest of the day go. Nothing more needs doing tonight."],
  ['sleep-05', "Soften your face. Let your jaw loosen and your eyes rest."],
  ['sleep-06', "Let your shoulders sink. Let your arms grow heavy and still."],
  ['sleep-07', "Let your legs and feet sink down. Your whole body is supported."],
  ['sleep-08', "Keep breathing slowly. If thoughts come, let them pass. It is fine to drift off."],
  ['reset-01', "Stop for a moment. Put down what you are holding."],
  ['reset-02', "Breathe in for four, and out for six. Again, slowly."],
  ['reset-03', "Feel your feet on the floor. You are here, and you are steady."],
  ['reset-04', "Pick one small next step. That is all you need to do."],
  ['cue-ten-left', "Ten seconds left."],
  ['cue-countdown', "Three, two, one."],
];
// Words only: lower case, digits 1 to 5 as words, no punctuation. So the
// app's "5 things you can see." and "Hands. tense." match the script.
const NUM = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };
const norm = (t) => String(t).toLowerCase().replace(/\b([1-5])\b/g, (_, d) => NUM[d]).replace(/[^a-z0-9]+/g, ' ').trim(); // other numbers kept (Plank, 50 / 60 seconds)
const CLIPS = new Map(CLIP_LINES.map(([file, words]) => [norm(words), `${CLIP_DIR}${file}.mp3`]));
export const clipFor = (text) => CLIPS.get(norm(text)) || '';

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
// Sound check log (05/12/2026): what happened to the last few lines. Not shown
// anywhere; handy to show on screen when a sound problem needs checking.
export const voiceLog = [];
const note = (m) => { voiceLog.push(m); if (voiceLog.length > 6) voiceLog.shift(); };
let seq = 0;       // bumped by every speak() and stopSpeaking(), so a late clip never plays
let pending = null; // { text, force } while waiting for the delay, null once it starts
let pausedLine = null; // set by pauseSpeaking(): what to do on resumeSpeaking()
// Clips play through Web Audio (fetched, decoded, kept in memory), not an
// audio element: on Android an audio element fed from the service worker
// cache can stay silent (sf-v171 fix, 05/12/2026).
let actx = null;
let source = null;
const buffers = new Map();

function audioCtx() {
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    actx = new C();
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

// Call at the very start of a tap that opens a player (before any await), so
// the voice's audio context is made and started inside the tap. A context made
// later, outside a tap, can stay silent on Android (sf-v172, 05/12/2026).
// The one audio context for the whole app (Scott, 05/12/2026): voice clips and
// the bowls share it. Two contexts at once left the voice silent on Scott's
// phone in 5-4-3-2-1. Never closed; made and started inside a tap.
export function sharedAudioContext() { return audioCtx(); }

export function unlockVoice() {
  const c = audioCtx();
  if (!c) return;
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050); // one silent sample
    src.connect(c.destination);
    src.start();
  } catch { /* ignore */ }
}

function loadClip(url) {
  if (!buffers.has(url)) {
    const p = (async () => {
      const c = audioCtx();
      if (!c) throw new Error('No Web Audio');
      const res = await fetch(url);
      if (!res.ok) throw new Error('Clip not found');
      return c.decodeAudioData(await res.arrayBuffer());
    })();
    p.catch(() => buffers.delete(url)); // try again next time
    buffers.set(url, p);
  }
  return buffers.get(url);
}

async function playClip(url, my) {
  const c = audioCtx();
  note(`ctx ${c ? c.state : 'none'}`);
  const buf = await loadClip(url);
  note(`loaded ${buf.duration.toFixed(1)}s, ctx ${c.state}`);
  if (my !== seq) { note('cancelled'); return; }
  if (c.state !== 'running') {
    await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 600))]);
    if (c.state !== 'running') throw new Error(`Audio blocked (${c.state})`);
  }
  if (my !== seq) { note('cancelled'); return; }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(c.destination);
  src.onended = () => { if (source === src) source = null; };
  src.start();
  source = src;
  note(`playing ${url.split('/').pop()} (${c.state}, ${c.sampleRate} Hz, out ${c.destination.maxChannelCount}ch)`);
}

function stopAll() {
  clearTimeout(timer);
  if (source) { try { source.stop(); } catch { /* already stopped */ } source = null; }
  const s = synth();
  if (s) s.cancel();
}

async function sayWithPhone(text) {
  const s = synth();
  if (!s || !ttsSupported()) return;
  const voice = cached || await pickVoice();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
  u.rate = RATE;
  u.pitch = PITCH;
  u.volume = 1;
  s.speak(u);
}

// Says the text (after `delay` ms, so it does not talk over the bowl): the
// recorded clip when there is one, otherwise the phone voice (also if the clip
// cannot play). Anything already being said is stopped first. `force` speaks
// even when the voice is switched off (Settings preview).
export async function speak(text, { delay = 0, force = false } = {}) {
  if (!text || (!force && !voiceOn())) { note(text ? 'voice off' : 'no text'); return; }
  stopAll();
  const my = ++seq;
  const clip = clipFor(text);
  if (clip) { audioCtx(); loadClip(clip).catch(() => {}); } // start now, inside the tap where possible
  else if (ttsSupported() && !cached) await pickVoice();
  if (my !== seq) return;
  pending = { text, force };
  timer = setTimeout(() => {
    if (my !== seq) return;
    pending = null;
    if (!force && !voiceOn()) return;
    if (!clip) { note('no clip, phone voice'); sayWithPhone(text); return; }
    playClip(clip, my).catch((e) => { note(`failed: ${e && e.message}`); if (my === seq) sayWithPhone(text); });
  }, delay);
}

export function stopSpeaking() {
  seq++;
  pending = null;
  pausedLine = null;
  stopAll();
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}

// Pause and Resume in the timed players (Scott, 05/12/2026): a recorded clip
// stops where it is and carries on from there. A line still waiting for its
// delay, or said by the phone voice, is said again on Resume.
export function pauseSpeaking(text) {
  pausedLine = null;
  if (source && actx && actx.state === 'running') {
    actx.suspend().catch(() => {});
    pausedLine = { clip: true };
    return;
  }
  const again = pending || (synth() && synth().speaking ? { text, force: false } : null);
  seq++;
  pending = null;
  stopAll();
  if (again && again.text) pausedLine = again;
}

export function resumeSpeaking() {
  const p = pausedLine;
  pausedLine = null;
  if (!p) return;
  if (p.clip) { if (actx) actx.resume().catch(() => {}); return; }
  speak(p.text, { delay: 200, force: p.force });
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
