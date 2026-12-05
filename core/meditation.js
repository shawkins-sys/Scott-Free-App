// Meditation and Grounding (on Mind and Body since 05/12/2026; first built on Wellbeing, Scott 26/11/2026).
// Three guided exercises in a full-screen overlay styled like Box breathing:
// - 5-4-3-2-1 senses, Body scan and Muscle release: timed steps that move on by themselves,
//   with a ring showing time left, Pause and Skip.
// Uses the breathing vibration setting at each step change. Sounds (Settings,
// Breathing, "Gentle bowl sounds in meditation", default on): a soft singing
// bowl at each step change in the timed exercises and a double bowl at the end.
// The screen is kept on, and timed exercises pause when the app is hidden.
import { getBreathingSettings, holdScreenOn } from './breathing.js';
import { speak, stopSpeaking, voiceOn, speakerButton, unlockVoice, sharedAudioContext, pauseSpeaking, resumeSpeaking } from './voice.js';

export const EXERCISES = [
  {
    id: 'senses',
    title: '5-4-3-2-1 senses',
    blurb: 'Grounding through what is around you. Moves on by itself, so you can close your eyes.',
    length: 'About 2.5 min',
    mode: 'timed', // was tap-through; timed so it runs with eyes closed (Scott, 05/12/2026)
    steps: [
      { title: 'Get settled', text: 'Wherever you are, pause. Take one slow breath in and out.', secs: 15 },
      { count: 5, title: 'Things you can see', text: 'Look around slowly. Name each one in your head.', secs: 30 },
      { count: 4, title: 'Things you can feel', text: 'Your feet on the floor, the seat under you, the air on your skin.', secs: 25 },
      { count: 3, title: 'Things you can hear', text: 'Near or far. Let each sound come and go.', secs: 25 },
      { count: 2, title: 'Things you can smell', text: 'If nothing comes, think of two smells you like.', secs: 20 },
      { count: 1, title: 'Thing you can taste', text: 'Or one thing you are grateful for today.', secs: 20 },
      { title: 'Back to now', text: 'One more slow breath. Notice how you feel.', secs: 15 },
    ],
  },
  {
    id: 'bodyscan',
    title: 'Body scan',
    blurb: 'Move your attention slowly from your feet to your head.',
    length: 'About 4 min',
    mode: 'timed',
    steps: [
      { title: 'Get comfortable', text: 'Sit or lie down. Let your eyes close or soften.', secs: 20 },
      { title: 'Your breath', text: 'Notice your breathing. No need to change it.', secs: 20 },
      { title: 'Feet and toes', text: 'Notice any warmth, pressure or tingling. Let them soften.', secs: 25 },
      { title: 'Legs', text: 'Calves, knees, thighs. Let them feel heavy.', secs: 25 },
      { title: 'Hips and lower back', text: 'Notice where you are supported. Let go a little more.', secs: 25 },
      { title: 'Stomach and chest', text: 'Feel them rise and fall with each breath.', secs: 25 },
      { title: 'Hands and arms', text: 'Fingers, palms, wrists, up to the elbows and shoulders.', secs: 25 },
      { title: 'Shoulders and neck', text: 'Let your shoulders drop away from your ears.', secs: 25 },
      { title: 'Face and jaw', text: 'Unclench your jaw. Soften your forehead and eyes.', secs: 25 },
      { title: 'Whole body', text: 'Feel your whole body at once, breathing and at rest.', secs: 25 },
    ],
  },
  {
    id: 'muscle',
    title: 'Muscle release',
    blurb: 'Tense each muscle group for a few seconds, then let it go.',
    length: 'About 4 min',
    mode: 'timed',
    steps: [
      { title: 'Get comfortable', text: 'Sit or lie down. Breathe slowly. Tense gently, never to the point of pain.', secs: 15 },
      ...[
        ['Hands', 'Make tight fists.'],
        ['Arms', 'Bend your elbows and tighten your upper arms.'],
        ['Shoulders', 'Lift your shoulders up towards your ears.'],
        ['Face', 'Scrunch your eyes and press your lips together.'],
        ['Stomach', 'Pull your stomach in tight.'],
        ['Legs', 'Press your knees together and tighten your thighs.'],
        ['Feet', 'Curl your toes down.'],
      ].flatMap(([part, how]) => [
        { title: `${part}: tense`, text: `${how} Hold it.`, secs: 10, tense: true }, // 10 s (was 5, Scott 05/12/2026): the recorded line finishes, then the hold
        { title: `${part}: release`, text: 'Let go all at once. Notice the difference.', secs: 20 },
      ]),
      { title: 'Whole body', text: 'Let your whole body feel loose and heavy. Breathe slowly.', secs: 20 },
    ],
  },
  {
    id: 'reset',
    title: 'One-minute reset',
    blurb: 'A quick reset for a stressful moment. Works anywhere, even at work.',
    length: '1 min',
    mode: 'timed',
    textOnly: true,
    steps: [
      { title: 'Stop', text: 'Stop for a moment. Put down what you are holding.', secs: 10 },
      { title: 'Breathe', text: 'Breathe in for four, and out for six. Again, slowly.', secs: 20 },
      { title: 'Ground', text: 'Feel your feet on the floor. You are here, and you are steady.', secs: 15 },
      { title: 'Next step', text: 'Pick one small next step. That is all you need to do.', secs: 15 },
    ],
  },
  {
    id: 'sleep',
    title: 'Sleep wind-down',
    blurb: 'Slow and quiet for bedtime. Ends with one soft bowl, no words.',
    length: 'About 4 min',
    mode: 'timed',
    textOnly: true,
    sleep: true, // quiet ending: one very soft bowl, no voice or vibration (Scott, 05/12/2026)
    steps: [
      { title: 'Settle', text: 'Settle in. Lie down if you can, and let your body feel heavy.', secs: 20 },
      { title: 'Breath', text: 'Breathe in slowly through your nose, and let a long breath out. Let each out-breath be a little longer.', secs: 30 },
      { title: 'Today', text: 'Think of one thing from today that went well. Let it stay with you for a moment.', secs: 35 },
      { title: 'Let go', text: 'Now let the rest of the day go. Nothing more needs doing tonight.', secs: 35 },
      { title: 'Face', text: 'Soften your face. Let your jaw loosen and your eyes rest.', secs: 30 },
      { title: 'Shoulders and arms', text: 'Let your shoulders sink. Let your arms grow heavy and still.', secs: 30 },
      { title: 'Legs', text: 'Let your legs and feet sink down. Your whole body is supported.', secs: 30 },
      { title: 'Drift', text: 'Keep breathing slowly. If thoughts come, let them pass. It is fine to drift off.', secs: 30 },
    ],
  },
];

// Settings: the chime lives with the breathing settings (settings.data.breathing.chime).
export async function getChimeSetting() {
  try { return (await getBreathingSettings()).chime !== false; } catch { return true; }
}

// Singing bowl (Scott, 03/12/2026): a soft struck-bowl tone made in the app
// (no audio file), played at each step change in the timed exercises so the
// change is clear with eyes closed. Inharmonic partials with a slow fade and a
// slight beat give the bowl sound. `pitch` in Hz; `level` 0 to 1.
export function playBowl(ctx, { pitch = 196, level = 1, length = 5 } = {}) {
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = ctx.currentTime + 0.03;
  const out = ctx.createGain();
  out.gain.value = 0.16 * level;
  out.connect(ctx.destination);
  [[1, 1, 1], [2.76, 0.45, 0.7], [5.4, 0.18, 0.45], [1.004, 0.6, 1]].forEach(([ratio, amp, decay]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = pitch * ratio;
    const end = now + length * decay;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(amp, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(end + 0.05);
  });
}

const RING_R = 96;
const RING_C = 2 * Math.PI * RING_R;

export async function runMeditation(id) {
  unlockVoice(); // inside the starting tap, so recorded clips can play
  const ex = EXERCISES.find((e) => e.id === id);
  if (!ex) return;
  // Sound must be unlocked during the tap that started the exercise, so the
  // audio context is made before anything else waits.
  let ctx = null;
  try { ctx = sharedAudioContext(); } catch { ctx = null; } // shared with the voice

  let vibrate = true;
  try { vibrate = (await getBreathingSettings()).vibrate; } catch { /* default on */ }
  const chime = await getChimeSetting();
  if (!chime && ctx) { ctx = null; }
  const buzz = (p) => { if (vibrate && 'vibrate' in navigator) navigator.vibrate(p); };
  const releaseScreen = await holdScreenOn();
  const timed = ex.mode === 'timed';

  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'breathe meditate';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', ex.title);
    el.innerHTML = `
      <div class="breathe-inner meditate-inner">
        <p class="breathe-round" aria-live="polite"></p>
        <div class="meditate-visual">
          ${timed ? `<svg viewBox="0 0 220 220" class="meditate-ring" aria-hidden="true">
            <circle cx="110" cy="110" r="${RING_R}" class="breathe-track"/>
            <circle cx="110" cy="110" r="${RING_R}" class="meditate-arc" transform="rotate(-90 110 110)"
              style="stroke-dasharray:${RING_C};stroke-dashoffset:0"/>
          </svg>` : ''}
          <span class="meditate-big" aria-hidden="true"></span>
        </div>
        <p class="breathe-step meditate-title" aria-live="assertive"></p>
        <p class="meditate-text"></p>
        <div class="meditate-actions">
          ${timed ? '<button class="pill-btn" type="button" data-pause>Pause</button>' : '<button class="pill-btn meditate-next" type="button" data-next>Next</button>'}
          <button class="pill-btn breathe-skip" type="button" data-skip>Skip</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    // Speaker button (Scott, 03/12/2026): reads each step aloud; on or off is
    // remembered on this phone. Turning it on reads the current step.
    el.appendChild(speakerButton((on) => { if (on && index >= 0 && !done) say(index, 0); }));
    const roundEl = el.querySelector('.breathe-round');
    const bigEl = el.querySelector('.meditate-big');
    const titleEl = el.querySelector('.meditate-title');
    const textEl = el.querySelector('.meditate-text');
    const arc = el.querySelector('.meditate-arc');
    const pauseBtn = el.querySelector('[data-pause]');
    const nextBtn = el.querySelector('[data-next]');

    let index = -1;
    let done = false;
    let raf = 0;
    let stepStart = 0;   // performance.now() when the current step began (timed)
    let pausedAt = 0;    // 0 when running

    // What the voice says for a step: its title, then the instruction.
    // textOnly: the recording is the step text alone (Sleep wind-down, One-minute reset).
    const spoken = (step) => ex.textOnly ? step.text : `${step.count ? `${step.count} ${step.title.toLowerCase()}` : step.title.replace(":", ".")}. ${step.text}`;
    const say = (i, delay) => speak(spoken(ex.steps[i]), { delay });

    const close = (delay = 0, { keepVoice = false } = {}) => {
      if (done) return;
      done = true;
      if (!keepVoice) stopSpeaking();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onHidden);
      setTimeout(() => {
        el.classList.add('closing');
        releaseScreen();
        setTimeout(() => {
          el.remove();
          resolve();
        }, 250);
      }, delay);
    };

    const finish = () => {
      cancelAnimationFrame(raf);
      roundEl.textContent = '';
      bigEl.textContent = '';
      if (arc) arc.style.strokeDashoffset = '0';
      titleEl.textContent = 'Well done';
      textEl.textContent = 'Take a moment before you carry on.';
      el.querySelector('.meditate-actions').hidden = true;
      if (ex.sleep) {
        // Sleep wind-down: one very soft bowl, no words or vibration, so it does not wake you.
        titleEl.textContent = 'Sleep well';
        textEl.textContent = '';
        if (ctx) { ctx.resume().catch(() => {}); playBowl(ctx, { pitch: 174.6, level: 0.35, length: 8 }); }
        close(4000, { keepVoice: true });
        return;
      }
      buzz([60, 80, 60]);
      // End: the bowl struck twice, deeper and longer, so it reads as finished.
      if (ctx) {
        ctx.resume().catch(() => {});
        playBowl(ctx, { pitch: 174.6, length: 7 });
        setTimeout(() => playBowl(ctx, { pitch: 174.6, level: 0.7, length: 7 }), 1400);
      }
      // With the voice on, wait for it to finish the closing words.
      const voice = voiceOn();
      if (voice) speak('Well done. Take a moment before you carry on.', { delay: 1600 });
      close(voice ? 6000 : 2600, { keepVoice: true });
    };

    const show = (i) => {
      index = i;
      const step = ex.steps[i];
      roundEl.textContent = `Step ${i + 1} of ${ex.steps.length}`;
      titleEl.textContent = step.count ? `${step.count} ${step.title.toLowerCase()}` : step.title;
      textEl.textContent = step.text;
      el.classList.toggle('tense', !!step.tense);
      if (!timed) {
        bigEl.textContent = step.count ? String(step.count) : '';
        el.classList.toggle('meditate-plain', !step.count);
        nextBtn.textContent = i === ex.steps.length - 1 ? 'Finish' : 'Next';
      }
      if (i > 0) buzz(step.tense ? [40, 50, 40] : 50);
      // Timed exercises: a bowl at each new step (a lighter, higher one when
      // it is time to tense a muscle group).
      if (i > 0 && timed && ctx) playBowl(ctx, step.tense ? { pitch: 392, level: 0.6, length: 3 } : { pitch: 196 });
      // Voice a moment after the bowl so they do not overlap.
      // Tap-through (5-4-3-2-1): the line plays straight from the tap, as Android
      // only lets this one sound when it starts inside the tap (Scott, 05/12/2026).
      say(i, !timed ? 0 : i > 0 && ctx ? 900 : 300);
    };

    // Timed: move on when each step's time is up; the ring empties as it goes.
    const frame = (now) => {
      if (done || pausedAt) return;
      const step = ex.steps[index];
      const ms = step.secs * 1000;
      const t = Math.max(0, now - stepStart);
      if (t >= ms) {
        if (index >= ex.steps.length - 1) { finish(); return; }
        stepStart += ms;
        show(index + 1);
        raf = requestAnimationFrame(frame);
        return;
      }
      bigEl.textContent = String(Math.ceil((ms - t) / 1000));
      arc.style.strokeDashoffset = `${RING_C * (t / ms)}`;
      raf = requestAnimationFrame(frame);
    };

    const pause = () => {
      if (!timed || pausedAt || done) return;
      pausedAt = performance.now();
      cancelAnimationFrame(raf);
      pauseSpeaking(spoken(ex.steps[index])); // the voice stops where it is
      pauseBtn.textContent = 'Resume';
      el.classList.add('paused');
    };
    const resume = () => {
      if (!pausedAt || done) return;
      stepStart += performance.now() - pausedAt;
      pausedAt = 0;
      pauseBtn.textContent = 'Pause';
      el.classList.remove('paused');
      resumeSpeaking(); // the voice carries on from where it paused
      raf = requestAnimationFrame(frame);
    };
    // Leaving the app pauses a timed exercise, so no steps are missed.
    const onHidden = () => { if (document.visibilityState === 'hidden') pause(); };
    document.addEventListener('visibilitychange', onHidden);

    el.querySelector('[data-skip]').addEventListener('click', () => close());
    if (pauseBtn) pauseBtn.addEventListener('click', () => (pausedAt ? resume() : pause()));
    if (nextBtn) nextBtn.addEventListener('click', () => {
      if (index >= ex.steps.length - 1) finish(); else show(index + 1);
    });

    // Tap-through: a Begin screen first, so the first line also starts from a tap.
    const ready = () => {
      roundEl.textContent = '';
      bigEl.textContent = '';
      el.classList.add('meditate-plain');
      titleEl.textContent = ex.title;
      textEl.textContent = ex.blurb;
      nextBtn.textContent = 'Begin';
    };

    if (timed) { show(0); stepStart = performance.now(); raf = requestAnimationFrame(frame); }
    else ready();
  });
}
