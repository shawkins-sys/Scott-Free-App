// Exercise page (Scott, 05/12/2026; plan in claude/EXERCISE-PLAN.md).
// Replaces Tools in the phone bottom bar. Three parts:
//   1. Next session: the suggested routine at 10, 15 or 20 minutes.
//   2. Routines: Upper body and Core and back, each startable directly.
//   3. Moves: tap any move for its settings sheet (level, sets, work, rest,
//      include, reset) and to start that move on its own.
// Full sessions count (check-in tick, step up count, next routine); single moves do not.
import { openOverlay } from '../../core/overlay.js';
import { runExercise } from '../../core/exercise.js';
import { mountFigure } from '../../core/exercise-figures.js';
import {
  ROUTINES, MAX_LEVEL, LIMITS, LENGTHS, getExerciseState, saveExerciseState, nextRoutineId,
  buildSession, resolveMove, setMoveSettings, resetMove, setLevel, stepUpDue, stepUp, notYet,
  stepDownAll, canStepUp, canStepDown,
} from '../../core/exercise-data.js';
import { formatKey } from '../../core/keydates.js';

const mins = (secs) => `${Math.round(secs / 30) / 2} min`.replace('.5 min', '½ min');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "2 x 40s, rest 20s" / "30s each side" / "75s"
function doseText(m) {
  const work = m.sides ? `${m.work}s each side` : `${m.work}s`;
  const sets = m.sets > 1 ? `${m.sets} x ${work}` : work;
  return m.rest ? `${sets}, rest ${m.rest}s` : sets;
}

function chipsHtml(id, state, chosen) {
  return `<div class="ex-chips" role="radiogroup" aria-label="Session length">${LENGTHS.map((n) => {
    const secs = buildSession(id, n, state).secs;
    // One rounded time per button (Scott, 05/12/2026): the real length, to the minute.
    return `<button type="button" class="ex-chip${n === chosen ? ' on' : ''}" role="radio" aria-checked="${n === chosen}" data-len="${n}" data-routine="${id}">${Math.max(1, Math.round(secs / 60))} min</button>`;
  }).join('')}</div>`;
}

function movesHtml(id, state) {
  return `<ul class="ex-moves">${ROUTINES[id].moves.map((mv) => {
    const m = resolveMove(mv, state.levels, state.moves);
    const lvl = m.level ? `Level ${m.level}. ` : '';
    return `<li><button type="button" class="ex-move${m.off ? ' off' : ''}" data-move="${m.key}">
      <span><strong>${esc(m.name)}</strong><span class="muted small">${m.off ? 'Skipped' : `${lvl}${doseText(m)}${m.custom ? ' (yours)' : ''}`}</span></span>
      <span class="ex-move-go" aria-hidden="true">›</span></button></li>`;
  }).join('')}</ul>`;
}

async function renderPage(container) {
  const state = await getExerciseState();
  const len = LENGTHS.includes(state.length) ? state.length : 10;
  const next = nextRoutineId(state);
  const nr = ROUTINES[next];
  const startable = (id) => buildSession(id, 10, state).moves.length > 0;
  const due = stepUpDue(state);
  const last = state.lastDay ? `Last session ${formatKey(state.lastDay)}.` : 'No sessions yet.';

  container.innerHTML = `
    <div class="card ex-next">
      <p class="muted small">Next session</p>
      <h2 class="card-title">${nr.title}</h2>
      ${chipsHtml(next, state, len)}
      <button type="button" class="pill-btn meditate-next" data-start="${next}"${startable(next) ? '' : ' disabled'}>Start</button>
      <div class="ex-stepup">
        ${due ? `<p><strong>Ready to step up?</strong><br><span class="muted small">${state.atLevel} sessions at this level. Stepping up makes the strength moves one level harder.</span></p>` : '<p class="muted small">Difficulty: every strength move, one level at a time. Change single moves below.</p>'}
        <div class="meditate-actions">
          <button type="button" class="pill-btn" data-down${canStepDown(state) ? '' : ' disabled'}>Step down</button>
          <button type="button" class="pill-btn" data-up${canStepUp(state) ? '' : ' disabled'}>Step up</button>
          ${due ? '<button type="button" class="pill-btn" data-later>Not yet</button>' : ''}
        </div>
      </div>
    </div>
    ${Object.values(ROUTINES).map((r) => `
      <div class="card collapsible collapsed ex-routine">
        <div class="card-row"><h2 class="card-title" role="button" aria-expanded="false">${r.title}</h2></div>
        <p class="muted small">Tap a move to change it or do it on its own.</p>
        ${movesHtml(r.id, state)}
        ${chipsHtml(r.id, state, len)}
        <button type="button" class="pill-btn" data-start="${r.id}"${startable(r.id) ? '' : ' disabled'}>Start ${r.title}</button>
        ${startable(r.id) ? '' : '<p class="muted small">Every move is skipped. Include at least one to start.</p>'}
      </div>`).join('')}
    <p class="muted small ex-foot">Sessions done: ${state.total || 0}. ${last} Full sessions tick Exercise in the next day's check-in; single moves do not.</p>`;

  const refresh = () => renderPage(container);
  container.querySelectorAll('.collapsible').forEach((card) => card.addEventListener('click', (e) => {
    const t = e.target.closest('.card-title');
    if (!t || t.closest('.card') !== card) return;
    card.classList.toggle('collapsed');
    t.setAttribute('aria-expanded', String(!card.classList.contains('collapsed')));
  }));
  // One length choice, remembered, shared by every Start on the page.
  container.querySelectorAll('[data-len]').forEach((b) => b.addEventListener('click', async () => {
    const n = Number(b.dataset.len);
    await saveExerciseState({ ...(await getExerciseState()), length: n });
    refresh();
  }));
  container.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', async () => {
    await runExercise(b.dataset.start, { minutes: len });
    refresh();
  }));
  container.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => openMove(b.dataset.move, refresh)));
  const act = (sel, fn) => { const b = container.querySelector(sel); if (b) b.addEventListener('click', async () => { await saveExerciseState(fn(await getExerciseState())); refresh(); }); };
  act('[data-up]', stepUp);
  act('[data-down]', stepDownAll);
  act('[data-later]', notYet);
}

// ---- Move settings sheet ----
function openMove(key, onDone) {
  const routine = Object.values(ROUTINES).find((r) => r.moves.some((m) => m.key === key));
  const base = routine.moves.find((m) => m.key === key);
  let raf = 0, fig = null;
  const stop = () => { cancelAnimationFrame(raf); if (fig) fig.destroy(); fig = null; };
  const close = openOverlay(resolveMove(base, {}, {}).name, (body) => {
    const draw = async () => {
      stop();
      const state = await getExerciseState();
      const m = resolveMove(base, state.levels, state.moves);
      const def = resolveMove(base, state.levels, {});
      const stepper = (f, label, unit) => {
        const [lo, hi] = LIMITS[f];
        return `<div class="ex-step"><span>${label}</span>
          <button type="button" class="icon-btn" data-dec="${f}" aria-label="Less ${label.toLowerCase()}"${m[f] <= lo ? ' disabled' : ''}>−</button>
          <strong>${m[f]}${unit}</strong>
          <button type="button" class="icon-btn" data-inc="${f}" aria-label="More ${label.toLowerCase()}"${m[f] >= hi ? ' disabled' : ''}>+</button></div>`;
      };
      body.innerHTML = `
        <div class="ex-stage ex-preview"></div>
        <p class="ex-cue">${esc(m.cue)}</p>
        ${base.levels ? `<p class="muted small">Level</p><div class="ex-chips ex-levels-pick">${base.levels.map((l, i) => `
          <button type="button" class="ex-chip${m.level === i + 1 ? ' on' : ''}" data-level="${i + 1}">${i + 1}<span>${esc(l.name)}</span></button>`).join('')}</div>` : ''}
        ${stepper('sets', 'Sets', '')}
        ${stepper('work', m.sides ? 'Work (each side)' : 'Work', 's')}
        ${stepper('rest', 'Rest', 's')}
        <p class="muted small">This move: ${mins(m.secs)}. Default: ${doseText(def)}.</p>
        <label class="ex-include"><input type="checkbox" data-include${m.off ? '' : ' checked'}> Include in sessions</label>
        <div class="meditate-actions">
          <button type="button" class="pill-btn meditate-next" data-solo>Start this move</button>
          <button type="button" class="pill-btn" data-reset${m.custom || m.off ? '' : ' disabled'}>Reset to default</button>
        </div>
        <p class="muted small">Doing a move on its own does not tick Exercise in the check-in.</p>`;
      // Preview at the move's own pace.
      fig = mountFigure(body.querySelector('.ex-preview'), m.anim);
      const t0 = performance.now();
      const tick = (now) => { if (!fig) return; fig.frame(((now - t0) / 1000) / m.tempo); raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);

      const save = async (fn) => { await saveExerciseState(fn(await getExerciseState())); draw(); };
      body.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => save((s) => setLevel(s, key, Number(b.dataset.level)))));
      const bump = (f, dir) => save((s) => {
        const cur = resolveMove(base, s.levels, s.moves)[f];
        const [lo, hi, step] = LIMITS[f];
        const v = Math.min(hi, Math.max(lo, cur + dir * step));
        return setMoveSettings(s, key, { [f]: v === resolveMove(base, s.levels, {})[f] ? null : v });
      });
      body.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => bump(b.dataset.dec, -1)));
      body.querySelectorAll('[data-inc]').forEach((b) => b.addEventListener('click', () => bump(b.dataset.inc, 1)));
      body.querySelector('[data-include]').addEventListener('change', (e) => save((s) => setMoveSettings(s, key, { off: e.target.checked ? null : true })));
      body.querySelector('[data-reset]').addEventListener('click', () => save((s) => resetMove(s, key)));
      body.querySelector('[data-solo]').addEventListener('click', async () => {
        stop();
        close();
        await runExercise(null, { move: key });
        onDone();
      });
    };
    draw();
  }, { onClose: () => { stop(); onDone(); } });
}

export default {
  id: 'exercise',
  title: 'Exercise',
  async render(container) {
    container.innerHTML = '<p class="muted small">Loading...</p>';
    await renderPage(container);
  },
};
