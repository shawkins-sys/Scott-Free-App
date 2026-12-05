// Morning exercises: routines, levels and saved progress (Scott, 04/12/2026).
// Plan: claude/FUTURE-UPDATES.md item 10. Two 10 minute bodyweight routines,
// Upper body (A) and Core and back (B) (renamed from Day A and Day B, Scott 04/12/2026),
// that alternate by completed session, so a missed day never skips one.
//
// Routines are plain data so moves can be changed easily. A move:
//   key     id used for saved levels
//   name    shown and spoken
//   cue     one short instruction, shown and spoken
//   anim    figure id in core/exercise-figures.js (undrawn ids show a placeholder)
//   work    seconds of work per set (per side when `sides`)
//   rest    seconds of rest after each set (0 for none)
//   sets    number of sets (default 1)
//   sides   true: work is done once per side, with no rest between sides
//   tempo   seconds per rep or breath; the figure moves at this pace
//   levels  strength moves only: [level 1, level 2, level 3], each overriding
//           any of the fields above. The session stays 10 minutes at every level.
// Saved in settings.data.exercise, with a copy on this device (`sf-exercise`).
import { getSettings, updateSettings } from './wellbeing.js';
import { todayKey } from './date.js';

export const ROUTINES = {
  A: {
    id: 'A', title: 'Upper body', short: 'Upper body', // push and open up
    moves: [
      { key: 'armcircles', name: 'Shoulder rolls and arm circles', cue: 'Roll your shoulders back a few times, then make slow, big circles with your arms.', anim: 'armcircles', work: 60, tempo: 4 },
      { key: 'catcow', name: 'Cat-cow', cue: 'On hands and knees. Round your back up, then let it dip as you lift your head.', anim: 'catcow', work: 60, tempo: 6 },
      { key: 'pressup', work: 40, rest: 20, sets: 2, tempo: 3, levels: [
        { name: 'Incline press-ups', cue: 'Hands on a worktop or bed edge. Lower your chest slowly, then push back up.', anim: 'pressup-incline' },
        { name: 'Knee press-ups', cue: 'Knees down, body straight from knees to head. Lower slowly, push back up.', anim: 'pressup-knees' },
        { name: 'Press-ups', cue: 'Body straight, hands under your shoulders. Lower slowly, push back up.', anim: 'pressup' },
      ] },
      { key: 'pike', work: 30, rest: 15, levels: [
        { name: 'Pike hold', cue: 'Hips high, arms straight. Push the floor away and breathe.', anim: 'pike', tempo: 5 },
        { name: 'Partial pike press-ups', cue: 'Hips high. Bend your elbows a little to lower your head, then press up.', anim: 'pike-partial', tempo: 3 },
        { name: 'Pike press-ups', cue: 'Hips high. Lower your head towards the floor, then press back up.', anim: 'pike-press', tempo: 3 },
      ] },
      { key: 'planktaps', name: 'Plank shoulder taps', cue: 'High plank. Tap the opposite shoulder, keeping your hips still.', anim: 'planktaps', work: 40, rest: 20, tempo: 3 }, // one tap per 3 s, as the animation
      { key: 'dips', work: 40, rest: 20, tempo: 3, levels: [
        { name: 'Tricep dips, knees bent', cue: 'Hands on a chair or bed edge, knees bent. Lower slowly, then push up.', anim: 'dips-bent' },
        { name: 'Tricep dips, legs straight', cue: 'Hands on a chair or bed edge, legs straight. Lower slowly, then push up.', anim: 'dips-straight' },
        { name: 'Slow tricep dips', cue: 'Legs straight. Lower for a count of three, then push up.', anim: 'dips-straight', tempo: 4.5 },
      ] },
      // Replaced the doorway chest stretch (Scott, 04/12/2026): it could not be animated clearly side-on.
      { key: 'chestopener', name: 'Behind-back chest opener', cue: 'Stand tall and clasp your hands behind you. Squeeze your shoulder blades together and gently lift your arms.', anim: 'chestopener', work: 60, tempo: 6 },
      // Replaced thread the needle (Scott, 04/12/2026): it could not be animated clearly.
      { key: 'ceilingreach', name: 'All-fours reach to the ceiling', cue: 'On hands and knees. Reach one arm up to the ceiling, turning your chest and head to follow it, then bring it back down.', anim: 'ceilingreach', work: 30, sides: true, tempo: 6 },
      { key: 'childpose', name: "Child's pose", cue: 'Knees wide, sit back on your heels, arms long. Breathe slowly.', anim: 'childpose', work: 75, tempo: 8 },
    ],
  },
  B: {
    id: 'B', title: 'Core and back', short: 'Core and back', // pull, core and back
    moves: [
      { key: 'neckrolls', name: 'Neck and shoulder rolls', cue: 'Slowly roll your head from side to side, then roll your shoulders back.', anim: 'neckrolls', work: 60, tempo: 6 },
      // Replaced open book rotations (Scott, 04/12/2026): sideways moves do not animate clearly.
      { key: 'kneelingsuperman', name: 'Kneeling superman', cue: 'On hands and knees. Reach one arm forward and the opposite leg back, keeping your back flat, then bring them in.', anim: 'kneelingsuperman', work: 30, sides: true, tempo: 4 },
      { key: 'ytw', work: 40, rest: 20, sets: 2, levels: [
        { name: 'Y-T-W raises', cue: 'Lie face down. Lift your arms into a Y, then a T, then a W. Squeeze your shoulder blades.', anim: 'ytw', tempo: 8 }, // one loop = Y, T, W and back
        { name: 'Y-T-W raises with a hold', cue: 'Face down. Y, T, then W, holding each at the top for two seconds.', anim: 'ytw', tempo: 10 },
        { name: 'Y-T-W raises, long hold', cue: 'Face down. Y, T, then W, holding each at the top for three seconds.', anim: 'ytw', tempo: 12 },
      ] },
      { key: 'superman', work: 30, rest: 15, sets: 2, levels: [
        { name: 'Superman hold', cue: 'Lie face down. Lift your arms, chest and legs a little, and hold.', anim: 'superman', tempo: 6 },
        { name: 'Superman with arm pulses', cue: 'Hold the superman and pulse your arms in small lifts.', anim: 'superman-pulse', tempo: 1.5 },
        { name: 'Long superman hold', cue: 'Lift your arms, chest and legs, and hold for the full 40 seconds.', anim: 'superman', tempo: 6, work: 40, rest: 5 },
      ] },
      // Replaced reverse snow angels (Scott, 05/12/2026): it could not be animated clearly.
      { key: 'chestlift', name: 'Prone chest lift', cue: 'Lie face down, forearms on the mat in front of you. Lift your chest a little and squeeze your shoulder blades back, then lower slowly.', anim: 'chestlift', work: 40, rest: 20, tempo: 4 },
      { key: 'plank', tempo: 6, levels: [
        { name: 'Plank', cue: 'Forearms down, body straight, tummy tight. Breathe steadily.', anim: 'plank', work: 40, rest: 20 },
        { name: 'Plank, 50 seconds', cue: 'Forearms down, body straight, tummy tight. Breathe steadily.', anim: 'plank', work: 50, rest: 10 },
        { name: 'Plank, 60 seconds', cue: 'Forearms down, body straight, tummy tight. Breathe steadily.', anim: 'plank', work: 60, rest: 0 },
      ] },
      { key: 'cobra', name: 'Cobra stretch', cue: 'Lie face down, hands under your shoulders. Gently press your chest up, hips stay down.', anim: 'cobra', work: 45, tempo: 8 },
      { key: 'crossbody', name: 'Cross-body shoulder stretch', cue: 'Bring one arm across your chest and hold it gently with the other.', anim: 'crossbody', work: 30, sides: true, tempo: 8 },
      // Replaced child's pose with side reach (Scott, 05/12/2026): it could not be animated.
      // Own key so its settings stay separate from Upper body's child's pose.
      { key: 'childposeb', name: "Child's pose", cue: 'Knees wide, sit back on your heels, arms long. Breathe slowly.', anim: 'childpose', work: 45, tempo: 8 },
    ],
  },
};

export const MAX_LEVEL = 3;
export const STEP_UP_AFTER = 6;   // completed sessions at a level (3 of each routine)
export const SNOOZE_SESSIONS = 2; // "Not yet" asks again after 2 more sessions
export const STRENGTH_KEYS = Object.values(ROUTINES).flatMap((r) => r.moves.filter((m) => m.levels).map((m) => m.key));

// A move as it runs at the given level (fields merged, defaults filled).
// A move as it runs: routine defaults, then the level's fields, then Scott's
// own settings (`moves[key]`: work, rest, sets, off). Defaults filled.
export function resolveMove(move, levels = {}, overrides = {}) {
  const lvl = move.levels ? Math.min(MAX_LEVEL, Math.max(1, levels[move.key] || 1)) : null;
  const own = overrides[move.key] || {};
  const m = { rest: 0, sets: 1, sides: false, ...move, ...(lvl ? move.levels[lvl - 1] : {}) };
  for (const f of ['work', 'rest', 'sets']) if (Number.isFinite(own[f])) m[f] = own[f];
  m.off = !!own.off;
  m.custom = ['work', 'rest', 'sets'].some((f) => Number.isFinite(own[f]));
  m.strength = !!move.levels;
  delete m.levels;
  m.level = lvl;
  m.secs = moveSeconds(m);
  return m;
}
export const moveSeconds = (m) => m.sets * (m.work * (m.sides ? 2 : 1) + m.rest);

// Limits for the settings steppers.
export const LIMITS = { work: [10, 180, 5], rest: [0, 90, 5], sets: [1, 6, 1] };

export const LENGTHS = [10, 15, 20];

// A routine at a length (Scott, 05/12/2026). Scott's settings are the 10
// minute base; 15 and 20 add the difference on top: an extra set for each
// strength move in turn, then 15 s more on the stretches and mobility moves,
// until the total is within 30 s of the target. Skipped moves are left out.
export function buildSession(routineId, minutes, state) {
  const moves = ROUTINES[routineId].moves.map((mv) => resolveMove(mv, state.levels, state.moves)).filter((m) => !m.off);
  const base = moves.reduce((n, m) => n + m.secs, 0);
  const target = base + Math.max(0, (minutes || 10) - 10) * 60;
  let total = base;
  const strength = moves.filter((m) => m.strength);
  const others = moves.filter((m) => !m.strength);
  for (let round = 0; round < 50 && target - total > 30; round++) {
    let added = false;
    for (const m of strength) {
      const cost = m.work * (m.sides ? 2 : 1) + m.rest;
      if (m.sets < LIMITS.sets[1] + 2 && total + cost <= target + 30) { m.sets += 1; total += cost; added = true; }
    }
    for (const m of others) {
      const cost = 15 * (m.sides ? 2 : 1) * m.sets;
      if (target - total > 30 && total + cost <= target + 30) { m.work += 15; total += cost; added = true; }
    }
    if (!added) break;
  }
  moves.forEach((m) => { m.secs = moveSeconds(m); });
  return { moves, secs: moves.reduce((n, m) => n + m.secs, 0) };
}

// One move on its own, with Scott's settings (no scaling).
export function singleMove(key, state) {
  for (const r of Object.values(ROUTINES)) {
    const mv = r.moves.find((m) => m.key === key);
    if (mv) { const m = resolveMove(mv, state.levels, state.moves); m.off = false; return { moves: [m], secs: m.secs, routine: r }; }
  }
  return null;
}

// Change Scott's own settings for a move (null clears that field).
export function setMoveSettings(state, key, patch) {
  const cur = { ...((state.moves || {})[key] || {}) };
  for (const [f, v] of Object.entries(patch)) { if (v === null || v === undefined || v === false) delete cur[f]; else cur[f] = v; }
  const moves = { ...(state.moves || {}) };
  if (Object.keys(cur).length) moves[key] = cur; else delete moves[key];
  return { ...state, moves };
}
export const resetMove = (state, key) => setMoveSettings(state, key, { work: null, rest: null, sets: null, off: null });

// Level picked any time (the step up count carries on).
export const setLevel = (state, key, level) => ({ ...state, levels: { ...state.levels, [key]: Math.min(MAX_LEVEL, Math.max(1, level)) } });

export const routineSeconds = (id, state, minutes = 10) => buildSession(id, minutes, state).secs;

// ---- saved progress ----
const LOCAL = 'sf-exercise';
const DEFAULT = { last: null, lastDay: null, levels: {}, moves: {}, atLevel: 0, askAt: STEP_UP_AFTER, total: 0 };

function readLocal() { try { return JSON.parse(localStorage.getItem(LOCAL) || 'null'); } catch { return null; } }
function writeLocal(s) { try { localStorage.setItem(LOCAL, JSON.stringify(s)); } catch { /* ignore */ } }

// Account copy when online, else this device's copy.
export async function getExerciseState() {
  try {
    const s = (await getSettings()).exercise;
    if (s) { writeLocal(s); return { ...DEFAULT, ...s }; }
  } catch { /* offline */ }
  return { ...DEFAULT, ...(readLocal() || {}) };
}

export async function saveExerciseState(state) {
  writeLocal(state);
  try { await updateSettings({ exercise: state }); } catch (err) { console.warn('Exercise progress kept on this device for now', err); }
}

export const nextRoutineId = (state) => (state.last === 'A' ? 'B' : 'A');

// Some strength moves can still go up a level.
export const canStepUp = (state) => STRENGTH_KEYS.some((k) => (state.levels[k] || 1) < MAX_LEVEL);
export const stepUpDue = (state) => canStepUp(state) && state.atLevel >= (state.askAt || STEP_UP_AFTER);

// After a completed session. Returns the new state.
export function recordSession(state, routineId) {
  return { ...state, last: routineId, lastDay: todayKey(), atLevel: (state.atLevel || 0) + 1, total: (state.total || 0) + 1 };
}

// "Step up": every strength move below the top goes up one level; the count restarts.
export function stepUp(state) {
  const levels = { ...state.levels };
  STRENGTH_KEYS.forEach((k) => { levels[k] = Math.min(MAX_LEVEL, (levels[k] || 1) + 1); });
  return { ...state, levels, atLevel: 0, askAt: STEP_UP_AFTER };
}
// "Step down" (Exercise page, Scott 05/12/2026): every strength move above level 1 goes down one.
export function stepDownAll(state) {
  const levels = { ...state.levels };
  STRENGTH_KEYS.forEach((k) => { levels[k] = Math.max(1, (levels[k] || 1) - 1); });
  return { ...state, levels, atLevel: 0, askAt: STEP_UP_AFTER };
}
export const canStepDown = (state) => STRENGTH_KEYS.some((k) => (state.levels[k] || 1) > 1);
export const notYet = (state) => ({ ...state, askAt: (state.atLevel || 0) + SNOOZE_SESSIONS });

// One move down (Settings). The count restarts so a step up is offered later.
export function stepDown(state, key) {
  const levels = { ...state.levels, [key]: Math.max(1, (state.levels[key] || 1) - 1) };
  return { ...state, levels, atLevel: 0, askAt: STEP_UP_AFTER };
}

// The day before a YYYY-MM-DD key.
export function dayBefore(key) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// For the check-in on `day`: was a session finished the day before?
export async function exercisedDayBefore(day = todayKey()) {
  const s = await getExerciseState();
  return !!s.lastDay && s.lastDay === dayBefore(day);
}
