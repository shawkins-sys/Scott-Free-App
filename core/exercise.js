// Morning exercises player (Scott, 04/12/2026). Same pattern as the timed
// meditations: full screen, screen kept on, spoken guidance on the shared
// speaker switch, Pause (also when the app is left) and an exit. Adds the
// moving figure (core/exercise-figures.js), the meditation bowl when each
// move's work is done, and progression at the end.
// Finishing a session ticks Exercise in the next day's check-in.
import { getBreathingSettings, holdScreenOn } from './breathing.js';
import { getChimeSetting, playBowl } from './meditation.js';
import { speak, stopSpeaking, voiceOn, speakerButton, unlockVoice, sharedAudioContext, pauseSpeaking, resumeSpeaking } from './voice.js';
import { mountFigure } from './exercise-figures.js';
import {
  ROUTINES, buildSession, singleMove, getExerciseState, saveExerciseState, recordSession,
  stepUpDue, stepUp, notYet,
} from './exercise-data.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// The session as a list of timed parts: work (per set, per side) and rests.
function buildParts(moves) {
  const parts = [];
  moves.forEach((m, mi) => {
    for (let set = 1; set <= m.sets; set++) {
      const sides = m.sides ? ['first', 'second'] : [null];
      sides.forEach((side) => parts.push({ mi, kind: 'work', secs: m.work, set, side }));
      if (m.rest) parts.push({ mi, kind: 'rest', secs: m.rest, set });
    }
  });
  parts.forEach((p, i) => {
    const next = parts[i + 1];
    // The move's work is done here: last work part before another move (or the end).
    p.lastWork = p.kind === 'work' && !parts.slice(i + 1).some((q) => q.mi === p.mi && q.kind === 'work');
    p.endsMove = !next || next.mi !== p.mi;
  });
  return parts;
}

// runExercise(routineId, { minutes }) runs a full session (counts, ticks the
// check-in, sets the next routine). runExercise(null, { move: key }) runs one
// move on its own with Scott's settings (does not count).
export async function runExercise(routineId, { minutes = 10, move = null } = {}) {
  unlockVoice(); // inside the starting tap, so recorded clips can play
  const pre = await getExerciseState();
  const single = move ? singleMove(move, pre) : null;
  if (move && !single) return;
  const routine = single ? single.routine : ROUTINES[routineId];
  if (!routine) return;
  const session = single || buildSession(routineId, minutes, pre);
  if (!session.moves.length) return;
  // Sound must be unlocked during the tap that started the session.
  let ctx = null;
  try { ctx = sharedAudioContext(); } catch { ctx = null; } // shared with the voice

  let vibrate = true;
  try { vibrate = (await getBreathingSettings()).vibrate; } catch { /* default on */ }
  if (!(await getChimeSetting()) && ctx) { ctx = null; }
  const buzz = (p) => { if (vibrate && 'vibrate' in navigator) navigator.vibrate(p); };
  const state = pre;
  const moves = session.moves;
  const parts = buildParts(moves);
  const total = parts.reduce((n, p) => n + p.secs, 0);
  const releaseScreen = await holdScreenOn();

  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'breathe meditate exercise';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', single ? moves[0].name : `Morning exercises, ${routine.short}`);
    el.innerHTML = `
      <div class="breathe-inner meditate-inner ex-inner">
        <p class="breathe-round ex-round" aria-live="polite"></p>
        <div class="ex-stage"></div>
        <div class="ex-bar" aria-hidden="true"><span></span></div>
        <div class="ex-row"><span class="ex-kind"></span><span class="ex-time" aria-hidden="true"></span></div>
        <p class="breathe-step meditate-title ex-title" aria-live="assertive"></p>
        <p class="meditate-text ex-text"></p>
        <div class="meditate-actions">
          <button class="pill-btn" type="button" data-pause>Pause</button>
          <button class="pill-btn" type="button" data-next>Skip move</button>
          <button class="pill-btn breathe-skip" type="button" data-skip>End</button>
        </div>
        <div class="ex-end" hidden></div>
      </div>`;
    document.body.appendChild(el);
    el.appendChild(speakerButton((on) => { if (on && index >= 0 && !done) announce(index, 0); }));
    const $ = (s) => el.querySelector(s);
    const roundEl = $('.ex-round'), stageEl = $('.ex-stage'), barEl = $('.ex-bar span');
    const kindEl = $('.ex-kind'), timeEl = $('.ex-time'), titleEl = $('.ex-title'), textEl = $('.ex-text');
    const pauseBtn = $('[data-pause]'), actions = $('.meditate-actions'), endEl = $('.ex-end');
    if (single) $('[data-next]').hidden = true; // one move: Pause and End only

    let index = -1, done = false, raf = 0, partStart = 0, pausedAt = 0;
    let figure = null, figureFor = '';
    let workTime = 0; // seconds of work so far in the current move (keeps the reps flowing across sets)

    const showFigure = (anim, mirror = false) => {
      const key = `${anim}|${mirror}`;
      if (figureFor === key) return;
      if (figure) figure.destroy();
      figure = mountFigure(stageEl, anim, { mirror });
      figureFor = key;
    };

    // What the voice says at the start of a part.
    const line = (i) => {
      const p = parts[i], m = moves[p.mi], prev = parts[i - 1];
      if (p.kind === 'work') {
        if (!prev || prev.mi !== p.mi) return `${m.name}. ${m.cue}${m.sides ? ' First side.' : ''}`;
        if (p.side === 'second') return 'Switch sides.';
        return `Set ${p.set}. Go.`;
      }
      const next = parts[i + 1];
      if (!next) return 'Rest.';
      if (next.mi === p.mi) return 'Rest. Next set coming up.'; // was "One more set to come" (Scott, 05/12/2026)
      return `Rest. Next, ${moves[next.mi].name}.`;
    };
    const announce = (i, delay) => speak(line(i), { delay });

    const close = (delay = 0, { keepVoice = false } = {}) => {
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

    const show = (i) => {
      const prev = parts[index];
      index = i;
      const p = parts[i], m = moves[p.mi];
      if (!prev || prev.mi !== p.mi) workTime = 0;
      roundEl.textContent = `Move ${p.mi + 1} of ${moves.length}${m.sets > 1 ? `, set ${p.set} of ${m.sets}` : ''}`;
      el.classList.toggle('resting', p.kind === 'rest');
      if (p.kind === 'work') {
        showFigure(m.anim, p.side === 'second');
        kindEl.textContent = p.side === 'first' ? 'First side' : p.side === 'second' ? 'Second side' : 'Work';
        titleEl.textContent = m.name;
        textEl.textContent = m.cue;
      } else {
        // Rest: the figure stops; before a new move, the next move is shown.
        const next = parts[i + 1];
        const nm = next && next.mi !== p.mi ? moves[next.mi] : null;
        if (nm) { showFigure(nm.anim); figure.frame(0); }
        kindEl.textContent = 'Rest';
        titleEl.textContent = 'Rest';
        textEl.textContent = nm ? `Next: ${nm.name}` : next ? 'One more set to come.' : '';
      }
      // The bowl when a move's work is done (here: the part after it starts).
      const bowl = prev && prev.lastWork;
      if (bowl && ctx) playBowl(ctx, { pitch: 196 });
      if (i > 0) buzz(p.kind === 'rest' ? 50 : [40, 50, 40]);
      announce(i, bowl && ctx ? 900 : 300);
    };

    const finish = async () => {
      done = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onHidden);
      if (figure) { figure.destroy(); figure = null; }
      el.classList.remove('resting');
      el.classList.add('ex-done');
      buzz([60, 80, 60]);
      if (ctx) {
        ctx.resume().catch(() => {});
        playBowl(ctx, { pitch: 174.6, length: 7 });
        setTimeout(() => playBowl(ctx, { pitch: 174.6, level: 0.7, length: 7 }), 1400);
      }
      roundEl.textContent = '';
      kindEl.textContent = '';
      timeEl.textContent = '';
      barEl.style.width = '100%';
      actions.hidden = true;
      titleEl.textContent = 'Well done';
      textEl.textContent = single ? `${moves[0].name} done.` : "Session done. Exercise will be ticked in tomorrow's check-in.";
      if (voiceOn()) speak(single ? 'Well done.' : 'Well done. Session complete.', { delay: 1600 });
      if (single) {
        endEl.hidden = false;
        endEl.innerHTML = '<button class="pill-btn meditate-next" type="button" data-close>Done</button>';
        endEl.querySelector('[data-close]').addEventListener('click', () => close(0, { keepVoice: true }));
        return;
      }

      let s = recordSession(state, routineId);
      await saveExerciseState(s);
      if (!stepUpDue(s)) {
        endEl.hidden = false;
        endEl.innerHTML = '<button class="pill-btn meditate-next" type="button" data-close>Done</button>';
        endEl.querySelector('[data-close]').addEventListener('click', () => close(0, { keepVoice: true }));
        return;
      }
      // Progression: 6 sessions at this level (3 of each routine).
      endEl.hidden = false;
      endEl.innerHTML = `
        <p class="ex-step-q"><strong>Ready to step up?</strong><br><span class="muted">You have done ${s.atLevel} sessions at this level. Stepping up makes the strength moves harder; the session stays 10 minutes. You can step a move back down in Settings.</span></p>
        <div class="meditate-actions">
          <button class="pill-btn meditate-next" type="button" data-up>Step up</button>
          <button class="pill-btn" type="button" data-later>Not yet</button>
        </div>`;
      const pick = async (fn) => { s = fn(s); await saveExerciseState(s); close(0, { keepVoice: true }); };
      endEl.querySelector('[data-up]').addEventListener('click', () => pick(stepUp));
      endEl.querySelector('[data-later]').addEventListener('click', () => pick(notYet));
    };

    const elapsedBefore = (i) => parts.slice(0, i).reduce((n, p) => n + p.secs, 0);

    let cue = -1;    // last part that had its "Ten seconds left"
    let cueEnd = -1; // last part that had its countdown
    const frame = (now) => {
      if (done || pausedAt) return;
      const p = parts[index];
      const ms = p.secs * 1000;
      const t = Math.max(0, now - partStart);
      if (t >= ms) {
        if (p.kind === 'work') workTime += p.secs;
        if (index >= parts.length - 1) { finish(); return; }
        partStart += ms;
        show(index + 1);
        raf = requestAnimationFrame(frame);
        return;
      }
      const m = moves[p.mi];
      // Timing cues on moves of 30 s or more (Scott, 05/12/2026): "Ten seconds
      // left." then "Three, two, one." (words 1 s apart, timed to the last 3 s).
      if (p.kind === 'work' && p.secs >= 30 && voiceOn()) {
        const left = ms - t;
        if (cue !== index * 2 + 1 && left <= 10000 && left > 8000) { cue = index * 2 + 1; speak('Ten seconds left.'); }
        if (cueEnd !== index && left <= 3150 && left > 1500) { cueEnd = index; speak('Three, two, one.'); }
      }
      if (p.kind === 'work' && figure) figure.frame((workTime + t / 1000) / m.tempo);
      timeEl.textContent = clock(Math.ceil((ms - t) / 1000));
      barEl.style.width = `${(100 * (elapsedBefore(index) + t / 1000)) / total}%`;
      raf = requestAnimationFrame(frame);
    };

    const pause = () => {
      if (pausedAt || done) return;
      pausedAt = performance.now();
      cancelAnimationFrame(raf);
      pauseSpeaking(line(index)); // the voice stops where it is
      pauseBtn.textContent = 'Resume';
      el.classList.add('paused');
    };
    const resume = () => {
      if (!pausedAt || done) return;
      partStart += performance.now() - pausedAt;
      pausedAt = 0;
      pauseBtn.textContent = 'Pause';
      el.classList.remove('paused');
      resumeSpeaking(); // the voice carries on from where it paused
      raf = requestAnimationFrame(frame);
    };
    // Skip move: jump to the start of the next move (the session still counts).
    const nextMove = () => {
      if (done) return;
      const cur = parts[index].mi;
      const j = parts.findIndex((p, i) => i > index && p.mi !== cur);
      if (j < 0) { finish(); return; }
      if (ctx) playBowl(ctx, { pitch: 196 });
      partStart = performance.now();
      if (pausedAt) { pausedAt = 0; pauseBtn.textContent = 'Pause'; el.classList.remove('paused'); }
      index = j - 1; // so show() treats it as a new move without a second bowl
      parts[index].lastWork = false;
      show(j);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    };
    const onHidden = () => { if (document.visibilityState === 'hidden') pause(); };
    document.addEventListener('visibilitychange', onHidden);

    pauseBtn.addEventListener('click', () => (pausedAt ? resume() : pause()));
    $('[data-next]').addEventListener('click', nextMove);
    $('[data-skip]').addEventListener('click', () => close());

    show(0);
    partStart = performance.now();
    raf = requestAnimationFrame(frame);
  });
}
