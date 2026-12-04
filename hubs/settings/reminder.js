// Settings, Daily routine, "Check-in reminder" (Scott, 03/12/2026).
// On/off is per phone; times are saved to the account. Phone only.
import { pushSupport, reminderOnHere, turnOn, turnOff, sendTest, getReminder, saveReminder } from '../../core/push.js';

const CUTOFF = '12:00'; // nothing is sent after this (keep in step with the push function)

const BLOCKED = 'Notifications are blocked for Scott Hub on this phone. To allow them: Android Settings, Apps, Scott Hub (or Chrome if Scott Hub is not listed), Notifications, then come back here.';

export async function renderReminderSettings(body) {
  const support = pushSupport();
  if (support === 'wall') { body.innerHTML = '<p class="muted small">The check-in reminder is set up on your phone.</p>'; return; }
  if (support === 'unsupported') { body.innerHTML = '<p class="muted small">This browser cannot show notifications from Scott Hub. Open it from the home screen icon in Chrome.</p>'; return; }
  if (support === 'nokey') { body.innerHTML = '<p class="muted small">The reminder is not set up yet (the notification key is missing).</p>'; return; }

  let on = await reminderOnHere();
  let r = await getReminder();

  const draw = () => {
    const blocked = pushSupport() === 'blocked';
    body.innerHTML = `
      <p class="muted small">A notification on this phone at the time below, only if today's check-in is not done yet. Tapping it opens the check-in. Nothing is sent after ${CUTOFF}.</p>
      ${blocked ? `<p class="small form-msg error">${BLOCKED}</p>` : ''}
      <label class="check"><input type="checkbox" name="on"${on && !blocked ? ' checked' : ''}${blocked ? ' disabled' : ''}> Remind me on this phone</label>
      <label class="check"><input type="checkbox" name="nudgeOn"${r.nudgeOn ? ' checked' : ''}> Second nudge if the first was not opened</label>
      <div class="field-pair">
        <label class="field"><span>Reminder time</span><input type="time" name="time" value="${r.time}" max="11:59"></label>
        <label class="field"><span>Nudge time</span><input type="time" name="nudge" value="${r.nudge}" max="${CUTOFF}"${r.nudgeOn ? '' : ' disabled'}></label>
      </div>
      ${on && !blocked ? '<div class="btn-row"><button class="pill-btn" type="button" data-test>Send a test</button></div>' : ''}
      <p class="form-msg" aria-live="polite"></p>`;
  };
  draw();

  const say = (text, error = false) => {
    const msg = body.querySelector('.form-msg');
    msg.textContent = text;
    msg.classList.toggle('error', error);
  };

  body.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.name === 'on') {
      t.disabled = true;
      if (t.checked) {
        const res = await turnOn();
        on = res === 'ok';
        draw();
        if (res === 'ok') say('Reminder on for this phone.');
        else if (res === 'blocked') say('Notifications are blocked, so the reminder cannot be switched on.', true);
        else if (res === 'denied') say('Notifications were not allowed. Switch the reminder on again to be asked again.', true);
        else say('That did not work. Please try again.', true);
      } else {
        const ok = await turnOff();
        on = !ok;
        draw();
        say(ok ? 'Reminder off for this phone.' : 'That did not work. Please try again.', !ok);
      }
      return;
    }
    if (t.name === 'time' || t.name === 'nudge' || t.name === 'nudgeOn') {
      const time = body.querySelector('[name=time]').value;
      const nudge = body.querySelector('[name=nudge]').value;
      const nudgeOn = body.querySelector('[name=nudgeOn]').checked;
      body.querySelector('[name=nudge]').disabled = !nudgeOn;
      if (!time || time >= CUTOFF) { say(`Choose a reminder time before ${CUTOFF}.`, true); return; }
      if (nudgeOn && (!nudge || nudge <= time || nudge > CUTOFF)) { say(`The nudge must be after the reminder and no later than ${CUTOFF}.`, true); return; }
      try { r = await saveReminder({ time, nudge: nudge || r.nudge, nudgeOn }); say('Saved.'); }
      catch { say('That did not save. Please try again.', true); }
    }
  });

  body.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-test]');
    if (!btn) return;
    btn.disabled = true;
    say('Sending...');
    const res = await sendTest();
    btn.disabled = false;
    if (res === 'ok') say('Test sent. It should arrive in a few seconds.');
    else if (res === 'notset') say('The private notification key is not saved in Supabase yet (VAPID_PRIVATE_KEY).', true);
    else if (res === 'badkey') say('The private notification key saved in Supabase is not a valid key. Paste it again from the key page.', true);
    else if (res === 'mismatch') say('The private notification key in Supabase belongs to a different key pair. Paste the private key from the latest key page.', true);
    else if (res === 'gone' || res === 'nosub') { on = false; draw(); say('This phone needs switching on again.', true); }
    else say('The test could not be sent. Please try again.', true);
  });
}
