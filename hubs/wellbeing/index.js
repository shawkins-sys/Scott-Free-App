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

// History shows a rolling window of 5 weeks, Monday first, ending with this
// week (Scott, 03/12/2026), so a new month still shows the end of the last.
// The arrows step a whole window back or forward (never past this week).
const WEEKS = 5;
const SHORT = MONTHS.map((x) => x.slice(0, 3));
const state = { offset: 0 }; // windows back from this week, remembered while the app is open
const toKey = (t) => new Date(t).toISOString().slice(0, 10);
const keyMs = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const DAY = 86400000;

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
  const sunday = t + ((7 - new Date(t).getUTCDay()) % 7) * DAY; // end of this week
  const endMs = sunday - state.offset * WEEKS * 7 * DAY;
  const startMs = endMs - (WEEKS * 7 - 1) * DAY;
  const first = toKey(startMs);
  const last = toKey(endMs);
  const label = (k) => `${k.slice(8, 10)} ${SHORT[Number(k.slice(5, 7)) - 1]}`;
  const year = Number(last.slice(0, 4));
  const heading = `${label(first)} to ${label(last)}${year !== Number(today.slice(0, 4)) || first.slice(0, 4) !== last.slice(0, 4) ? ` ${year}` : ''}`;

  card.innerHTML = `<h2 class="card-title">History</h2><p class="muted small">Loading...</p>`;
  let entries;
  try { entries = await listCheckins(first, toKey(endMs + DAY)); } catch (err) {
    console.error(err);
    card.innerHTML = '<h2 class="card-title">History</h2><p class="muted small">History is not available right now.</p>';
    return;
  }
  const byDay = new Map(entries.map((e) => [e.day, e]));
  const earliestFill = toKey(t - FILL_DAYS * DAY);

  const cells = [];
  for (let ms = startMs; ms <= endMs; ms += DAY) {
    const key = toKey(ms);
    const d = Number(key.slice(8, 10));
    const e = byDay.get(key);
    const mood = e && e.metrics && e.metrics.mood;
    const fillable = !e && key < today && key >= earliestFill;
    const cls = ['cal-cell', key === today ? 'today' : '', key > today ? 'future' : '', mood ? `dot-${mood} has` : '', d === 1 ? 'first' : '', fillable ? 'fillable' : ''].join(' ');
    // The 1st of each month carries a small month name so the change is clear.
    const text = d === 1 ? `<span class="cal-num">${d}<span class="cal-mon">${SHORT[Number(key.slice(5, 7)) - 1]}</span></span>` : String(d);
    cells.push(e
      ? `<button class="${cls}" data-day="${key}" aria-label="${dayLabel(key)} ${formatKey(key)}, mood ${mood} of 5">${text}</button>`
      : fillable
        ? `<button class="${cls}" data-fill="${key}" aria-label="${dayLabel(key)} ${formatKey(key)}, no check-in. Tap to fill it in">${text}</button>`
        : `<span class="${cls}">${text}</span>`);
  }
  const count = entries.length;

  card.innerHTML = `
    <h2 class="card-title">History</h2>
    <div class="period-nav">
      <button class="icon-btn" data-step="1" aria-label="Previous ${WEEKS} weeks">&lsaquo;</button>
      <span>${heading}</span>
      <button class="icon-btn" data-step="-1" aria-label="Next ${WEEKS} weeks"${state.offset === 0 ? ' disabled' : ''}>&rsaquo;</button>
    </div>
    <div class="cal-grid cal-dow">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="cal-grid">${cells.join('')}</div>
    <p class="muted small cal-legend">Colour shows mood: <span class="dot dot-1 mini-dot"></span>1 (low) to <span class="dot dot-5 mini-dot"></span>5 (great).
      ${count} check-in${count === 1 ? '' : 's'} in these ${WEEKS} weeks. Tap a day to see it; a dashed day in the last week can be filled in.</p>`;

  card.onclick = (ev) => {
    const step = ev.target.closest('[data-step]');
    if (step && !step.disabled) {
      state.offset = Math.max(0, state.offset + Number(step.dataset.step));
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
            <button class="pill-btn" data-meditate="${x.id}">Start</button></li>`).join('')}</ul></div>`;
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
