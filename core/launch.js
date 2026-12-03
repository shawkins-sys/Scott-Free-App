// Launch actions (Scott, 03/12/2026).
// - Home screen shortcut "Check in" (long-press the icon): opens at ?go=checkin.
//   Before today's check-in, Home already shows the form; after it, Wellbeing
//   opens with today's check-in ready to edit.
// - Share to Scott Hub (Android Share menu): text or a link arrives as
//   ?share_title=&share_text=&share_url=. After the check-in (standing rule),
//   a sheet asks: add as a quick note, or add to a list.
// The address is cleaned straight away so a reload does not repeat the action.
import { getTodayCheckin } from './wellbeing.js';
import { openOverlay } from './overlay.js';
import { esc } from './wellbeing.js';
import { noteReminderTap } from './push.js';

const KEY = 'sf-launch';

export function captureLaunch() {
  const q = new URLSearchParams(location.search);
  const go = q.get('go');
  if (q.get('from') === 'reminder') noteReminderTap(); // tapped the check-in reminder
  const share = ['share_title', 'share_text', 'share_url'].map((k) => (q.get(k) || '').trim());
  if (!go && !share.some(Boolean)) return;
  const pending = {};
  if (go === 'checkin') pending.checkin = true;
  if (share.some(Boolean)) pending.share = { title: share[0], text: share[1], url: share[2] };
  try { sessionStorage.setItem(KEY, JSON.stringify(pending)); } catch { /* private mode */ }
  history.replaceState(history.state, '', location.pathname + (location.hash || '#/'));
}

function readPending() { try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch { return null; } }
function clearPending() { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } }

// A reminder tapped while the app is already open (message from sw.js).
export function launchCheckin() {
  try { sessionStorage.setItem(KEY, JSON.stringify({ checkin: true })); } catch { /* ignore */ }
  handleLaunch();
}

// Runs after the first route. Waits for today's check-in before acting.
export async function handleLaunch() {
  const pending = readPending();
  if (!pending) return;
  let entry = null;
  try { entry = await getTodayCheckin(); } catch { entry = null; }
  if (!entry) {
    window.addEventListener('sf:checkin-done', () => setTimeout(handleLaunch, 300), { once: true });
    return;
  }
  clearPending();
  if (pending.share) { openShareSheet(pending.share); return; }
  if (pending.checkin) {
    try { sessionStorage.setItem('sf-edit-today', '1'); } catch { /* ignore */ }
    if (location.hash === '#/hub/wellbeing') window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = '#/hub/wellbeing';
  }
}

// What was shared, as one line of text (links kept whole).
function sharedText({ title, text, url }) {
  const parts = [];
  if (title && !(text && text.includes(title))) parts.push(title);
  if (text) parts.push(text);
  if (url && !(text && text.includes(url))) parts.push(url);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

async function openShareSheet(shared) {
  const full = sharedText(shared);
  if (!full) return;
  const close = openOverlay('Add to Scott Hub', async (body) => {
    body.innerHTML = `
      <p class="share-preview">${esc(full.length > 300 ? `${full.slice(0, 300)}...` : full)}</p>
      <div class="share-actions">
        <button class="primary-btn" type="button" data-note>Add as a quick note</button>
        <p class="muted small share-label">Or add to a list</p>
        <div class="share-lists"><p class="muted small">Loading lists...</p></div>
      </div>
      <p class="form-msg" aria-live="polite"></p>`;
    const msg = body.querySelector('.form-msg');
    const done = (text) => { msg.classList.remove('error'); msg.textContent = text; body.querySelectorAll('button').forEach((b) => { b.disabled = true; }); setTimeout(() => close(), 1200); };
    const fail = () => { msg.classList.add('error'); msg.textContent = 'That did not save. Please try again.'; };

    body.querySelector('[data-note]').addEventListener('click', async () => {
      try {
        const { addNote } = await import('./notes.js');
        await addNote(full);
        done('Added to Quick notes.');
      } catch (err) { console.error(err); fail(); }
    });

    const listsEl = body.querySelector('.share-lists');
    try {
      const shop = await import('./shopping.js');
      try { await shop.refresh(); } catch { /* offline: device copy */ }
      const lists = shop.listsSorted();
      listsEl.innerHTML = lists.length
        ? lists.map((l) => `<button class="pill-btn" type="button" data-list="${esc(l.id)}">${esc(l.name)}</button>`).join('')
        : '<p class="muted small">No lists yet. Make one in Tools, Lists.</p>';
      listsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-list]');
        if (!btn) return;
        try {
          // The item name is the shared title or text; a link goes in the notes.
          const name = (shared.title || shared.text || shared.url).replace(/\s+/g, ' ').trim().slice(0, 120);
          const notes = shared.url && !name.includes(shared.url) ? shared.url : '';
          shop.addItem(btn.dataset.list, { name, qty: '', notes });
          done(`Added to ${btn.textContent}.`);
        } catch (err) { console.error(err); fail(); }
      });
    } catch (err) {
      console.error(err);
      listsEl.innerHTML = '<p class="muted small">Lists are not available right now.</p>';
    }
  });
}
