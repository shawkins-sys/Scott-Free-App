// Wellbeing hub: history calendar (tap today to view or edit today's check-in).
// Each day is coloured by that morning's mood; tap a day to see its check-in.
// Phrase management moved to Settings (15/11/2026).
// Phase 8: Trends card and a Box breathing button. Weekly review follows.
import { METRICS, getTodayCheckin, listCheckins, esc, levelOf } from '../../core/wellbeing.js';
import { renderCheckinForm, sleepOutOfRange } from '../../core/checkin.js';
import { openOverlay } from '../../core/overlay.js';
import { todayKey } from '../../core/date.js';
import { dayLabel } from '../../core/calendar.js';
import { formatKey } from '../../core/keydates.js';
import { renderTrends } from './trends.js';
import { isWall } from '../../core/device.js';
import { runBreathing } from '../../core/breathing.js';
import { EXERCISES, runMeditation } from '../../core/meditation.js';
import { runExercise } from '../../core/exercise.js';
import { ROUTINES, getExerciseState, nextRoutineId, routineSeconds } from '../../core/exercise-data.js';
import { listReviews, buildSnapshot, reviewHtml, weekStartOf, syncReviews } from '../../core/weekly.js';

// Weekly review card: this week so far (not saved) and Past reviews, newest first.
async function renderWeekly(card) {
  card.innerHTML = '<div class="card-row"><h2 class="card-title" role="button" aria-expanded="false">Weekly review</h2></div><p class="muted small">Loading...</p>';
  let reviews = [];
  try { await syncReviews(); reviews = await listReviews(); } catch (err) { console.warn(err); }
  card.innerHTML = `
    <div class="card-row"><h2 class="card-title" role="button" aria-expanded="${!card.classList.contains('collapsed')}">Weekly review</h2></div>
    <button class="pill-btn" data-week-now>This week so far</button>
    <h3 class="w-head">Past reviews</h3>
    ${reviews.length ? `<ul class="row-list">${reviews.map((r) => `
      <li><button class="row-btn" data-week="${r.week_start}"><span>Week of ${formatKey(r.week_start)}${r.reflection ? '<span class="muted small block">Reflection added</span>' : ''}</span>
        <span class="muted small">${r.reviewed ? 'Reviewed' : ''}</span></button></li>`).join('')}</ul>` : '<p class="muted small">Your first review is saved this Sunday.</p>'}`;
  card.onclick = async (e) => {
    if (e.target.closest('[data-week-now]')) {
      const ws = weekStartOf(todayKey());
      openOverlay('This week so far', async (body) => {
        body.innerHTML = '<p class="muted">Working it out...</p>';
        try { body.innerHTML = reviewHtml({ week_start: ws, snapshot: await buildSnapshot(ws) }, { showMoney: !isWall() }); }
        catch { body.innerHTML = '<p class="muted">Not available right now.</p>'; }
      });
      return;
    }
    const b = e.target.closest('[data-week]');
    if (!b) return;
    const r = reviews.find((x) => x.week_start === b.dataset.week);
    openOverlay(`Week of ${formatKey(r.week_start)}`, (body) => { body.innerHTML = reviewHtml(r, { showMoney: !isWall() }); });
  };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');

// Read-only summary of one check-in.
function summaryHtml(entry) {
  const m = entry.metrics || {};
  const rows = METRICS.map((x) => `
    <li><span>${x.label}</span><span class="dot dot-${levelOf(x.key, m[x.key])} mini" aria-label="${m[x.key]} of 5"><span>${m[x.key] ?? '-'}</span></span></li>`).join('');
  const hours = entry.hours_slept != null ? `${Number(entry.hours_slept)} h` : '-';
  return `
    <ul class="summary">${rows}
      <li><span>Hours slept</span><span${entry.hours_slept != null && sleepOutOfRange(Number(entry.hours_slept)) ? ' class="sleep-warn"' : ''}>${hours}</span></li>
      <li><span>Exercise yesterday</span><span>${entry.exercised ? 'Yes' : 'No'}</span></li>
    </ul>
    ${entry.note ? `<p class="note">${esc(entry.note)}</p>` : ''}
    ${m.late ? '<p class="muted small">Filled in later.</p>' : ''}`;
}

// Missed days (Scott, 03/12/2026): the last 7 days before today can be filled
// in or edited from History; they are marked as filled in later.
const FILL_DAYS = 7;

// History is the calendar month (Scott, 03/12/2026) and always opens on the
// current month. The empty boxes before the 1st show the end of the previous
// month, faded but coloured and tappable, so early days still have context.
const state = { month: null }; // 'YYYY-MM', remembered while the app is open
const DAY = 86400000;
const keyMs = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const toKey = (t) => new Date(t).toISOString().slice(0, 10);

async function renderHistory(card, onToday) {
  // Fill in or edit an earlier day, then redraw History.
  const editDay = (key, existing) => {
    const close = openOverlay(`${dayLabel(key)} (${formatKey(key)})`, (body) => renderCheckinForm(body, {
      existing,
      day: key,
      late: true,
      submitLabel: existing ? 'Save changes' : 'Save this day',
      onSaved: async () => { close(); await renderHistory(card, onToday); },
    }));
  };
  const today = todayKey();
  const t = keyMs(today);
  if (!state.month) state.month = today.slice(0, 7);
  const [y, m] = state.month.split('-').map(Number);
  const first = `${y}-${pad(m)}-01`;
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first

  card.innerHTML = `<h2 class="card-title">History</h2><p class="muted small">Loading...</p>`;
  let entries;
  const gridStart = toKey(keyMs(first) - lead * DAY); // Monday before the 1st
  try { entries = await listCheckins(gridStart, next); } catch (err) {
    console.error(err);
    card.innerHTML = '<h2 class="card-title">History</h2><p class="muted small">History is not available right now.</p>';
    return;
  }
  const byDay = new Map(entries.map((e) => [e.day, e]));
  const earliestFill = toKey(t - FILL_DAYS * DAY);

  const cells = [];
  const keys = [];
  for (let i = lead; i > 0; i--) keys.push(toKey(keyMs(first) - i * DAY)); // end of last month
  for (let d = 1; d <= daysIn; d++) keys.push(`${y}-${pad(m)}-${pad(d)}`);
  for (const key of keys) {
    const d = Number(key.slice(8, 10));
    const spill = key < first;
    const e = byDay.get(key);
    const mood = e && e.metrics && e.metrics.mood;
    const fillable = !e && key < today && key >= earliestFill;
    const cls = ['cal-cell', key === today ? 'today' : '', key > today ? 'future' : '', mood ? `dot-${mood} has` : '', fillable ? 'fillable' : '', spill ? 'spill' : ''].join(' ');
    cells.push(e
      ? `<button class="${cls}" data-day="${key}" aria-label="${dayLabel(key)}, mood ${mood} of 5">${d}</button>`
      : fillable
        ? `<button class="${cls}" data-fill="${key}" aria-label="${dayLabel(key)}, no check-in. Tap to fill it in">${d}</button>`
        : `<span class="${cls}">${d}</span>`);
  }
  const isCurrent = state.month === today.slice(0, 7);

  card.innerHTML = `
    <h2 class="card-title">History</h2>
    <div class="period-nav">
      <button class="icon-btn" data-step="-1" aria-label="Previous month">&lsaquo;</button>
      <span>${MONTHS[m - 1]} ${y}</span>
      <button class="icon-btn" data-step="1" aria-label="Next month"${isCurrent ? ' disabled' : ''}>&rsaquo;</button>
    </div>
    <div class="cal-grid cal-dow">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="cal-grid">${cells.join('')}</div>
    <p class="muted small cal-legend">Mood: <span class="dot dot-1 mini-dot"></span>1 low to <span class="dot dot-5 mini-dot"></span>5 great</p>`;

  card.onclick = (ev) => {
    const step = ev.target.closest('[data-step]');
    if (step && !step.disabled) {
      const n = y * 12 + (m - 1) + Number(step.dataset.step);
      state.month = `${Math.floor(n / 12)}-${pad((n % 12) + 1)}`;
      renderHistory(card, onToday);
      return;
    }
    const fill = ev.target.closest('[data-fill]');
    if (fill) { editDay(fill.dataset.fill, null); return; }
    const day = ev.target.closest('[data-day]');
    if (!day) return;
    const e = byDay.get(day.dataset.day);
    if (day.dataset.day === today) { onToday(); return; }
    const canEdit = e.day >= earliestFill;
    const close = openOverlay(`${dayLabel(e.day)} (${formatKey(e.day)})`, (body) => {
      body.innerHTML = summaryHtml(e) + (canEdit ? '<button class="pill-btn" type="button" data-edit-day>Edit this day</button>' : '');
      const btn = body.querySelector('[data-edit-day]');
      if (btn) btn.addEventListener('click', () => { close(); editDay(e.day, e); });
    });
  };
}

// Morning exercises card (sf-v145): the next routine (A and B alternate by
// completed session), when one was last done, and Start.
async function renderExerciseCard(body) {
  const st = await getExerciseState();
  const id = nextRoutineId(st);
  const r = ROUTINES[id];
  const mins = Math.round(routineSeconds(id, st.levels) / 60);
  const last = st.lastDay ? `Last done ${formatKey(st.lastDay)}.` : 'Not done yet.';
  body.innerHTML = `
    <p class="ex-card-line"><strong>Next: ${r.short}, ${r.title}</strong><br>
      <span class="muted small">${mins} minutes, no kit needed. ${last}</span></p>
    <button class="pill-btn" data-exercise>Start</button>`;
  body.querySelector('[data-exercise]').addEventListener('click', async () => {
    await runExercise(id);
    renderExerciseCard(body);
  });
}

export default {
  id: 'wellbeing',
  title: 'Wellbeing',
  async render(container) {
    container.innerHTML = `
      <div class="card" id="wb-history"></div>
      <div class="card" id="wb-trends"></div>
      <div class="card collapsible collapsed" id="wb-weekly"></div>
      <div class="card collapsible collapsed"><div class="card-row"><h2 class="card-title" role="button" aria-expanded="false">Box breathing</h2></div>
        <p class="muted small">Breathe in 4, hold 4, out 4, hold 4. Four rounds, about a minute.</p>
        <button class="pill-btn" data-breathe>Start</button></div>
      <div class="card collapsible collapsed"><div class="card-row"><h2 class="card-title" role="button" aria-expanded="false">Meditation and grounding</h2></div>
        <ul class="meditate-list">${EXERCISES.map((x) => `
          <li class="meditate-row"><div><strong>${x.title}</strong><p class="muted small">${x.blurb} ${x.length}.</p></div>
            <button class="pill-btn" data-meditate="${x.id}">Start</button></li>`).join('')}</ul></div>
      <div class="card collapsible collapsed" id="wb-exercise"><div class="card-row"><h2 class="card-title" role="button" aria-expanded="false">Morning exercises</h2></div>
        <div data-ex-body><p class="muted small">Loading...</p></div></div>`;
    renderExerciseCard(container.querySelector('[data-ex-body]'));
    container.querySelector('[data-breathe]').addEventListener('click', () => runBreathing());
    container.querySelectorAll('[data-meditate]').forEach((b) => b.addEventListener('click', () => runMeditation(b.dataset.meditate)));
    // Weekly review, Box breathing and Meditation open on tapping the heading; closed on
    // arrival, like Lists and Key dates in Plan (Scott, 24/11/2026).
    container.querySelectorAll('.collapsible').forEach((card) => {
      card.addEventListener('click', (e) => {
        const title = e.target.closest('.card-title');
        if (!title || title.closest('.card') !== card) return;
        card.classList.toggle('collapsed');
        title.setAttribute('aria-expanded', String(!card.classList.contains('collapsed')));
      });
    });
    const historyEl = container.querySelector('#wb-history');

    const editToday = async () => {
      const entry = await getTodayCheckin({ refresh: true });
      if (!entry) return;
      const close = openOverlay("Edit today's check-in", (body) => renderCheckinForm(body, {
        existing: entry,
        submitLabel: 'Save changes',
        onSaved: async () => { close(); await renderHistory(historyEl, editToday); },
      }));
    };

    // Home screen shortcut "Check in" after today's check-in: open it for editing.
    let editRequested = false;
    try { editRequested = sessionStorage.getItem('sf-edit-today') === '1'; sessionStorage.removeItem('sf-edit-today'); } catch { /* ignore */ }
    if (editRequested) setTimeout(editToday, 300);

    // The Today card was removed (Scott, 21/11/2026): tap today in the History
    // calendar to view and edit today's check-in.
    await Promise.all([renderHistory(historyEl, editToday), renderTrends(container.querySelector('#wb-trends')), renderWeekly(container.querySelector('#wb-weekly'))]);
  },
};
