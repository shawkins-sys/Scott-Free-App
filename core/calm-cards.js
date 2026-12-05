// Calm Home card row (phone): small glass squares that swipe sideways.
// Weather (tap: full forecast), Music (tap: opens Spotify), Lights (tap: sheet
// with the rooms), Calendar (tap: opens Google Calendar). Calendar events are
// not loaded here. Only drawn after today's check-in (see revealCalm).
// Lists (tap: Lists sheet) and Tools (tap: the Tools page) added 05/12/2026,
// when Exercise took the Tools place in the bottom bar.
import { openOverlay } from './overlay.js';
import { londonParts } from './date.js';
import { appLinkAttrs } from './applink.js';

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  music: svg('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
  bulb: svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  cal: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'),
  tools: svg('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
};

const card = (id, icon, big, small, extra = '') => `
  <${extra ? 'a' : 'button type="button"'} class="calm-card" data-card="${id}" ${extra}>
    <span class="calm-card-icon">${icon}</span>
    <span class="calm-card-text"><span class="calm-card-big">${big}</span><span class="calm-card-small">${small}</span></span>
  </${extra ? 'a' : 'button'}>`;

const hour12 = (t) => { // "2026-11-24T15:00" -> "3pm"
  const h = Number(t.slice(11, 13));
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
};

// ---------- Weather ----------
async function weatherCard(root) {
  const el = root.querySelector('[data-card="weather"]');
  try {
    const w = await import(new URL('../tiles/weather/index.js', import.meta.url).href);
    const d = await w.getWeather();
    const c = d.current;
    const [desc, kind] = w.describe(c.weather_code);
    let line = desc;
    const wet = (k) => ['drizzle', 'rain', 'snow', 'storm'].includes(k);
    if (!wet(kind)) {
      const start = w.nowIndex(d.hourly) + 1;
      for (let i = start; i < Math.min(start + 12, d.hourly.time.length); i += 1) {
        const k = w.describe(d.hourly.weather_code[i])[1];
        if (wet(k) && (d.hourly.precipitation_probability[i] || 0) >= 40) {
          line = `${k === 'snow' ? 'Snow' : k === 'storm' ? 'Storm' : 'Rain'} ${hour12(d.hourly.time[i])}`;
          break;
        }
      }
    }
    el.querySelector('.calm-card-icon').innerHTML = w.icon(c.weather_code, c.is_day);
    el.querySelector('.calm-card-big').textContent = w.deg(c.temperature_2m);
    el.querySelector('.calm-card-small').textContent = line;
    el.addEventListener('click', () => openOverlay('Weather', (c2) => w.default.renderExpanded(c2), { glass: true }));
  } catch (err) {
    console.warn('Weather card failed', err);
    el.querySelector('.calm-card-big').textContent = 'Weather';
    el.querySelector('.calm-card-small').textContent = 'Not available';
  }
}

// ---------- Row ----------
export function renderCardRow(slot) {
  if (!slot) return;
  slot.innerHTML = `
    <div class="calm-cards" role="list" aria-label="Quick cards">
      ${card('weather', '', '', 'Loading')}
      ${card('music', ICON.music, 'Music', 'Open Spotify', appLinkAttrs('spotify'))}
      ${card('lists', ICON.list, 'Lists', 'Shopping and more')}
      ${card('tools', ICON.tools, 'Tools', 'Timers, dates, notes', 'href="#/hub/plan"')}
      ${card('lights', ICON.bulb, 'Lights', 'Tap for rooms')}
      ${card('calendar', ICON.cal, 'Calendar', 'Open app', appLinkAttrs('calendar'))}
    </div>`;
  slot.hidden = false;
  weatherCard(slot);
  slot.querySelector('[data-card="lights"]').addEventListener('click', async () => {
    const mod = await import(new URL('../tiles/lights/index.js', import.meta.url).href);
    openOverlay('Lights', (c) => mod.default.renderExpanded(c), { glass: true });
  });
  slot.querySelector('[data-card="lists"]').addEventListener('click', async () => {
    const { renderShopping } = await import(new URL('../hubs/plan/shopping.js', import.meta.url).href);
    openOverlay('Lists', async (body) => {
      body.innerHTML = '<div class="calm-page tools-sheet"><div class="card"></div></div>';
      await renderShopping(body.querySelector('.card'));
    }, { glass: true });
  });
}
