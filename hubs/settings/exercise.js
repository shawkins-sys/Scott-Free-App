// Settings, Morning exercises (sf-v145): the level of each strength move,
// with Step down for any move that feels too hard. Stepping up is offered at
// the end of a session (after 6 sessions at a level), not here.
import { ROUTINES, MAX_LEVEL, getExerciseState, saveExerciseState, stepDown } from '../../core/exercise-data.js';

const STRENGTH = Object.values(ROUTINES).flatMap((r) => r.moves.filter((m) => m.levels).map((m) => ({ ...m, day: r.short })));

export async function renderExerciseSettings(container) {
  let state = await getExerciseState();
  const draw = (text = '', error = false) => {
    container.innerHTML = `
      <p class="muted small">Each strength move has ${MAX_LEVEL} levels. Step up is offered after 6 sessions at a level. Step a move down here if it feels too hard; the session stays 10 minutes.</p>
      <ul class="row-list ex-levels">${STRENGTH.map((m) => {
        const lvl = Math.min(MAX_LEVEL, state.levels[m.key] || 1);
        return `<li class="meditate-row"><div><strong>${m.levels[lvl - 1].name}</strong>
          <p class="muted small">${m.day}. Level ${lvl} of ${MAX_LEVEL}.</p></div>
          <button type="button" class="pill-btn" data-down="${m.key}"${lvl <= 1 ? ' disabled' : ''}>Step down</button></li>`;
      }).join('')}</ul>
      <p class="muted small">Sessions done: ${state.total || 0}. At this level: ${state.atLevel || 0}.</p>
      <p class="form-msg${error ? ' error' : ''}" aria-live="polite">${text}</p>`;
  };
  container.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-down]');
    if (!b || b.disabled) return;
    const before = state;
    state = stepDown(state, b.dataset.down);
    draw('Saving...');
    try { await saveExerciseState(state); draw('Saved.'); }
    catch (err) { console.error(err); state = before; draw('That did not save. Please try again.', true); }
  });
  draw();
}
