// Morning exercise figures (Scott, 04/12/2026): our own flat illustrated
// figure, drawn in SVG and moved by joint positions. No images or clips.
//
// Built to be swapped out. The player only uses mountFigure(el, id), which
// returns { frame(phase), destroy() }, where phase runs 0 to 1 through one rep
// or breath. To replace a move later (a better drawing, a Lottie file, a
// short clip), register a different kind for that id in FIGURES: the player,
// timings and routine data stay as they are. Unknown ids show the standing
// placeholder, so a routine never breaks for a missing drawing.

// ---- geometry ----
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const unit = (a) => mul(a, 1 / (Math.hypot(a[0], a[1]) || 1));
const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const attrs = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
const el = (tag, o) => `<${tag} ${attrs(o)}/>`;
const circle = (c, r, o) => el('circle', { cx: c[0].toFixed(1), cy: c[1].toFixed(1), r, ...o });

// A tapered limb, rounded at both ends: radius r1 at a, r2 at b.
function capsule(a, b, r1, r2) {
  const u = unit(sub(b, a)), n = [-u[1], u[0]];
  const p1 = add(a, mul(n, r1)), p2 = add(b, mul(n, r2)), p3 = sub(b, mul(n, r2)), p4 = sub(a, mul(n, r1));
  return `M${P(p1)}L${P(p2)}A${r2},${r2} 0 0 0 ${P(p3)}L${P(p4)}A${r1},${r1} 0 0 0 ${P(p1)}Z`;
}
const shape = (d, fill, o = {}) => el('path', { d, fill, ...o });

// Pose helpers for building moves (angles in degrees: 0 right, 90 down).
const L = { torso: 50, neck: 17, upper: 27, fore: 25, thigh: 40, shin: 38, foot: 12 };
const dir = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
const go = (p, deg, len) => add(p, mul(dir(deg), len));
// The middle joint (elbow or knee) between a and b; side 1 or -1 picks the bend.
function ik(a, b, l1, l2, side) {
  const d = sub(b, a), dist = Math.min(Math.hypot(d[0], d[1]), l1 + l2 - 0.01);
  const x = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const u = unit(d), n = [-u[1], u[0]];
  return add(add(a, mul(u, x)), mul(n, h * side));
}
const elbow = (s, w, side) => ik(s, w, L.upper, L.fore, side);
const knee = (h, f, side) => ik(h, f, L.thigh, L.shin, side);
// Spine middle: half way, pushed out sideways by `bend` (positive bends to the left of s to h).
const spine = (s, h, bend = 0) => { const u = unit(sub(h, s)); return add(lerp(s, h, 0.5), mul([-u[1], u[0]], bend)); };
// A straight body from shoulder to ankle (plank line).
const plankLine = (s, f) => ({ h: lerp(s, f, 50 / 128), k: lerp(s, f, 90 / 128), m: lerp(s, f, 25 / 128) });
// Standing, facing right, arms by the sides.
const FIGURES_STAND = () => ({ hd: [121, -27], s: [120, -10], m: [120, 15], h: [120, 40], e: [122, 15], w: [124, 38], k: [124, 77], f: [126, 113], t: [138, 117], e2: [117, 15], w2: [115, 38], k2: [114, 77], f2: [112, 113], t2: [124, 117] });
const loop = (a, b, at = 0.5) => [{ t: 0, p: a }, { t: at, p: b }, { t: 1, p: a }];

// Figure colours (the same in light and dark; the room follows the theme).
const C = {
  skin: '#f0bf98', skinFar: '#d39c76', shirt: '#3f8f7a', shirtFar: '#2c6b5b',
  shirtHi: '#57ad95', shirtLine: '#2a6656', shorts: '#2f3a4a', shortsFar: '#1f2733', band: '#242d3a',
  hair: '#161616', shoe: '#f7f7f5', sole: '#8b97a6', eye: '#2b2f33', lip: '#b9785c', brow: '#5a4638',
};

// Joints: hd head centre, s shoulder, m spine middle, h hip, e elbow, w wrist,
// k knee, f ankle, t toe. Far limbs e2 w2 k2 f2 t2 (copied a little behind the
// near ones if left out). front: 1 faces right, -1 faces left.
// muscles: chest, delt, tricep, back (tinted on the figure, always on).
// Stage: floor top at y 114, mat at 115 to 121.
const LYING = '0 20 240 108';
const STANDING = '0 -48 240 176';

const pressFrames = (up, down) => [{ t: 0, p: up }, { t: 0.62, p: down }, { t: 1, p: up }];

const FIGURES = {
  pressup: {
    kind: 'rig', view: LYING, front: -1, muscles: ['chest', 'delt', 'tricep'],
    frames: pressFrames(
      { hd: [34, 59], s: [50, 66], m: [73, 76], h: [96, 85.5], e: [50, 92], w: [50, 117], k: [133, 101], f: [168, 112], t: [159, 118] },
      { hd: [24, 97], s: [41, 100], m: [66, 102.5], h: [90, 105], e: [68, 98], w: [50, 117], k: [130, 109], f: [168, 112], t: [159, 118] }),
  },
  catcow: {
    kind: 'rig', view: LYING, front: -1, muscles: ['back'],
    frames: [
      { t: 0, p: { hd: [36, 55], s: [55, 68], m: [80, 79], h: [105, 74], e: [55, 93], w: [55, 117], k: [105, 113], f: [143, 113], t: [152, 117] } },
      { t: 0.5, p: { hd: [44, 85], s: [55, 70], m: [80, 57], h: [105, 74], e: [55, 94], w: [55, 117], k: [105, 113], f: [143, 113], t: [152, 117] } },
      { t: 1, p: { hd: [36, 55], s: [55, 68], m: [80, 79], h: [105, 74], e: [55, 93], w: [55, 117], k: [105, 113], f: [143, 113], t: [152, 117] } },
    ],
  },
  doorway: {
    kind: 'rig', view: STANDING, front: 1, prop: 'door', muscles: ['chest', 'delt'],
    frames: (() => {
      const rest = { hd: [122, -27], s: [121, -10], m: [121, 15], h: [120, 40], e: [95, -8], w: [95, -33], k: [132, 77], f: [140, 113], t: [152, 117], e2: [124, 17], w2: [126, 40], k2: [111, 77], f2: [104, 113], t2: [115, 117] };
      const lean = { hd: [131, -24], s: [128, -8], m: [126, 17], h: [125, 41], e: [96, -7], w: [95, -32], k: [136, 78], f: [140, 113], t: [152, 117], e2: [131, 19], w2: [133, 42], k2: [115, 78], f2: [104, 113], t2: [115, 117] };
      return [{ t: 0, p: rest }, { t: 0.35, p: lean }, { t: 0.75, p: lean }, { t: 1, p: rest }];
    })(),
  },
  // ---- Upper body (A), drawn 04/12/2026 (Phase 2, batch 1) ----
  armcircles: (() => {
    const base = { h: [120, 40], s: [120, -10], m: [120, 15], hd: [121, -27], k: [124, 77], f: [126, 113], t: [138, 117], k2: [115, 77], f2: [113, 113], t2: [125, 117] };
    // Big forward circles: down, forward, up, back, down.
    const angles = [90, 45, 0, -45, -90, -135, -180, -225, -270];
    return { kind: 'rig', view: '0 -68 240 196', front: 1, muscles: ['delt'], frames: angles.map((a, i) => ({
      t: i / 8, p: { ...base, e: go(base.s, a, L.upper), w: go(base.s, a, L.upper + L.fore), e2: go(base.s, a, L.upper - 3), w2: go(base.s, a, L.upper + L.fore - 4) },
    })) };
  })(),
  'pressup-incline': (() => {
    const f = [139, 112], w = [46, 66];
    const pose = (deg, side) => {
      const sh = go(f, deg, 128), b = plankLine(sh, f);
      return { s: sh, ...b, f, hd: go(sh, deg, L.neck), w, e: elbow(sh, w, side), t: [129, 117] };
    };
    return { kind: 'rig', view: '0 -30 240 158', front: -1, prop: 'bench', muscles: ['chest', 'delt', 'tricep'], frames: [{ t: 0, p: pose(228.6, -1) }, { t: 0.62, p: pose(213, -1) }, { t: 1, p: pose(228.6, -1) }] };
  })(),
  'pressup-knees': (() => {
    const k = [126, 113], w = [50, 117];
    const pose = (deg) => {
      const sh = go(k, deg, 90), h = lerp(sh, k, 50 / 90);
      return { s: sh, h, m: lerp(sh, h, 0.5), k, f: [158, 95], t: [167, 90], hd: go(sh, deg, L.neck), w, e: elbow(sh, w, 1) };
    };
    return { kind: 'rig', view: LYING, front: -1, muscles: ['chest', 'delt', 'tricep'], frames: [{ t: 0, p: pose(212.2) }, { t: 0.62, p: pose(188) }, { t: 1, p: pose(212.2) }] };
  })(),
  ...(() => {
    // Pike: hands and feet planted, hips high. Partial and full pike press-ups lower the head.
    const w = [48, 117];
    const hold = (fx) => {
      const f = [fx, 113], h = ik(w, f, 102, 78, -1), sh = lerp(w, h, 52 / 102);
      return { w, f, t: [fx - 9, 118], h, s: sh, m: lerp(sh, h, 0.5), k: lerp(h, f, 40 / 78), e: lerp(sh, w, 0.52), hd: add(go(sh, Math.atan2(w[1] - sh[1], w[0] - sh[0]) * 180 / Math.PI, 12), [7, 2]) };
    };
    const up = hold(150);
    const press = (dist) => {
      const sh = ik(w, up.h, dist, 50, -1);
      const a = Math.atan2(sh[1] - up.h[1], sh[0] - up.h[0]) * 180 / Math.PI;
      return { ...up, s: sh, m: lerp(sh, up.h, 0.5), e: elbow(sh, w, 1), hd: go(sh, a + 20, 15) };
    };
    const fig = (frames) => ({ kind: 'rig', view: '0 -12 240 140', front: -1, muscles: ['delt', 'tricep'], frames });
    return {
      pike: fig(loop(up, hold(146))),
      'pike-partial': fig([{ t: 0, p: up }, { t: 0.62, p: press(36) }, { t: 1, p: up }]),
      'pike-press': fig([{ t: 0, p: up }, { t: 0.62, p: press(21) }, { t: 1, p: up }]),
    };
  })(),
  planktaps: (() => {
    const sh = [50, 66], f = [168, 112], b = plankLine(sh, f);
    const down = { s: sh, ...b, f, t: [159, 118], hd: [34, 59], w: [50, 117], e: [50, 92], w2: [54, 115], e2: [53, 90] };
    const nearTap = { ...down, w: [57, 73], e: elbow(sh, [57, 73], -1) };
    const farTap = { ...down, w2: [60, 70], e2: elbow([53, 64], [60, 70], -1) };
    return { kind: 'rig', view: LYING, front: -1, muscles: ['delt', 'chest'], frames: [
      { t: 0, p: down }, { t: 0.25, p: nearTap }, { t: 0.5, p: down }, { t: 0.75, p: farTap }, { t: 1, p: down }] };
  })(),
  ...(() => {
    // Tricep dips: hands on the front edge of a chair or bed, behind the hips.
    const w = [58, 64];
    const pose = (sy, f, t) => {
      const sh = [68, sy], h = [70, sy + 50];
      return { s: sh, h, m: lerp(sh, h, 0.5), hd: go(sh, -86, L.neck), w, e: elbow(sh, w, 1), f, t, k: knee(h, f, -1) };
    };
    const fig = (f, t) => ({ kind: 'rig', view: '0 -30 240 158', front: 1, prop: 'chair', muscles: ['tricep', 'delt'],
      frames: [{ t: 0, p: pose(12, f, t) }, { t: 0.62, p: pose(36, f, t) }, { t: 1, p: pose(12, f, t) }] });
    return { 'dips-bent': fig([112, 113], [124, 117]), 'dips-straight': fig([142, 112], [150, 104]) };
  })(),
  threadneedle: (() => {
    const base = { s: [55, 69], h: [105, 74], m: [80, 70], k: [105, 113], f: [143, 113], t: [152, 117], w: [55, 117], e: [55, 93] };
    const open = { ...base, hd: [39, 60], w2: [60, 16], e2: [58, 42] };
    const sh = [62, 96];
    const thread = { ...base, s: sh, m: spine(sh, base.h, -4), hd: [46, 106], e: elbow(sh, base.w, 1), w2: [112, 112], e2: [88, 106] };
    return { kind: 'rig', view: '0 0 240 128', front: -1, muscles: ['back', 'delt'], frames: [
      { t: 0, p: open }, { t: 0.4, p: thread }, { t: 0.7, p: thread }, { t: 1, p: open }] };
  })(),
  childpose: (() => {
    const out = { h: [128, 96], k: [95, 113], f: [133, 114], t: [146, 116], s: [79, 106], hd: [62, 109], e: [55, 112], w: [30, 114] };
    const inh = { ...out, s: [80, 103], hd: [63, 107], e: [56, 111] };
    out.m = spine(out.s, out.h, 1.5); inh.m = spine(inh.s, inh.h, 4);
    return { kind: 'rig', view: LYING, front: -1, muscles: ['back'], frames: loop(out, inh, 0.45) };
  })(),
  // ---- Core and back (B), drawn 04/12/2026 (Phase 2, batch 2) ----
  // Face down moves share a base: lying flat, facing left, toes on the floor.
  ...(() => {
    const prone = (sy = 106, hy = 106) => {
      const sh = [70, sy], h = [120, hy];
      return { s: sh, h, m: spine(sh, h, 0), hd: [53, sy - 3], k: [160, 107], f: [198, 108], t: [203, 117] };
    };
    const arm = (sh, deg, bend = 0) => ({ e: go(sh, deg + bend, L.upper), w: go(go(sh, deg + bend, L.upper), deg - bend, L.fore) });
    const lying = (frames, muscles, extra = {}) => ({ kind: 'rig', view: LYING, front: -1, muscles, frames, ...extra });

    // Y-T-W: arms overhead (Y), out to the sides (T, seen end on), elbows bent (W).
    const lift = prone(102);
    const Y = { ...lift, ...arm(lift.s, 192) };
    const T = { ...lift, e: add(lift.s, [-1, -7]), w: add(lift.s, [-2, -13]) };
    const W = { ...lift, e: add(lift.s, [15, -7]), w: add(lift.s, [3, -13]) };

    // Superman: chest, arms and legs lifted, hips on the floor.
    const sup = (a, legUp) => ({ ...prone(98), hd: [53, 92], m: [96, 103], ...arm([72, 98], a), s: [72, 98], k: [160, 104], f: [196, 106 - legUp], t: [204, 110 - legUp] });

    // Reverse snow angels: arms sweep from the hips to overhead, just off the floor.
    const sa = prone(103);
    const angel = (w) => ({ ...sa, e: lerp(sa.s, w, 0.52), w });
    const hips = angel(go(sa.s, -5, 50)), side = { ...sa, e: add(sa.s, [-1, -7]), w: add(sa.s, [-2, -13]) }, over = angel(go(sa.s, 188, 50));

    // Cobra: hips stay down, hands under the shoulders, chest presses up.
    const cob = (deg, bend) => {
      const base = prone(), sh = go(base.h, deg, L.torso), w = [74, 116];
      return { ...base, s: sh, m: spine(sh, base.h, bend), hd: go(sh, deg + 25, L.neck), w, e: elbow(sh, w, 1) };
    };

    return {
      ytw: lying([{ t: 0, p: Y }, { t: 0.33, p: T }, { t: 0.66, p: W }, { t: 1, p: Y }], ['back', 'delt']),
      superman: lying(loop(sup(195, 6), sup(198, 9)), ['back']),
      'superman-pulse': lying(loop(sup(193, 7), sup(203, 7)), ['back', 'delt']),
      snowangels: lying([{ t: 0, p: hips }, { t: 0.25, p: side }, { t: 0.5, p: over }, { t: 0.75, p: side }, { t: 1, p: hips }], ['back', 'delt']),
      cobra: lying([{ t: 0, p: cob(180, 0) }, { t: 0.4, p: cob(208, 6) }, { t: 0.8, p: cob(208, 6) }, { t: 1, p: cob(180, 0) }], ['back'], { front: -1 }),
    };
  })(),
  plank: (() => {
    const pose = (sy) => {
      const sh = [62, sy], f = [186, 112], b = plankLine(sh, f);
      return { s: sh, ...b, f, t: [178, 118], e: [62, 112], w: [38, 114], hd: go(sh, Math.atan2(sh[1] - b.h[1], sh[0] - b.h[0]) * 180 / Math.PI, L.neck) };
    };
    return { kind: 'rig', view: LYING, front: -1, muscles: ['delt', 'back'], frames: loop(pose(88), pose(86.5)) };
  })(),
  neckrolls: (() => {
    const base = FIGURES_STAND();
    const head = (deg, lift = 0) => ({ ...base, s: [120, -10 - lift], hd: go([120, -10 - lift], deg, L.neck) });
    return { kind: 'rig', view: STANDING, front: 1, muscles: ['delt'], frames: [
      { t: 0, p: head(-88) }, { t: 0.25, p: head(-58) }, { t: 0.5, p: head(-88, 3) }, { t: 0.75, p: head(-112, 1) }, { t: 1, p: head(-88) }] };
  })(),
  openbook: (() => {
    // Lying on the side, seen from the front: knees bent, the top arm opens up and over.
    const sh = [78, 104], h = [128, 104];
    const base = { s: sh, h, m: spine(sh, h, 0), hd: [60, 101], k: [150, 90], f: [176, 108], t: [186, 112], k2: [153, 94], f2: [179, 111], t2: [189, 115], e2: add(sh, [-8, 7]), w2: add(sh, [-16, 10]) };
    const closed = { ...base, e: add(sh, [-8, 2]), w: add(sh, [-16, 4]) };
    const open = { ...base, hd: [60, 98], e: go(sh, -100, L.upper), w: go(sh, -100, L.upper + L.fore) };
    const wide = { ...base, hd: [61, 97], e: go(sh, -70, L.upper - 4), w: go(sh, -70, L.upper + L.fore - 12) };
    return { kind: 'rig', view: '0 0 240 128', front: -1, muscles: ['back', 'chest'], frames: [
      { t: 0, p: closed }, { t: 0.35, p: open }, { t: 0.55, p: wide }, { t: 0.75, p: open }, { t: 1, p: closed }] };
  })(),
  crossbody: (() => {
    // Standing: one arm across the chest (seen end on), the other hand pulls at the elbow.
    const base = FIGURES_STAND();
    const pose = (pull) => {
      const e = add(base.s, [16 - pull, 6]), w = add(base.s, [6 - pull, 9]);
      return { ...base, e, w, w2: add(e, [1, 3]), e2: add(base.s, [12, 22]) };
    };
    return { kind: 'rig', view: STANDING, front: 1, muscles: ['delt'], frames: loop(pose(0), pose(4)) };
  })(),
  childreach: (() => {
    const c = { h: [128, 96], k: [95, 113], f: [133, 114], t: [146, 116], s: [79, 106], hd: [62, 109], e: [55, 112], w: [30, 114] };
    c.m = spine(c.s, c.h, 1.5);
    // Hands walked to one side: seen from the side the arms look shorter and the body turns.
    const side = { ...c, s: [82, 104], hd: [66, 106], e: [64, 108], w: [46, 108], m: spine([82, 104], c.h, 4) };
    return { kind: 'rig', view: LYING, front: -1, muscles: ['back'], frames: [{ t: 0, p: c }, { t: 0.4, p: side }, { t: 0.7, p: side }, { t: 1, p: c }] };
  })(),
  // Placeholder for moves not drawn yet: standing tall, breathing gently.
  stand: {
    kind: 'rig', view: STANDING, front: 1, muscles: [],
    frames: (() => {
      const a = { hd: [121, -27], s: [120, -10], m: [120, 15], h: [120, 40], e: [122, 15], w: [124, 38], k: [124, 77], f: [126, 113], t: [138, 117], e2: [117, 15], w2: [115, 38], k2: [114, 77], f2: [112, 113], t2: [124, 117] };
      const b = { ...a, hd: [121, -29], s: [120, -12], m: [120, 14.5] };
      return [{ t: 0, p: a }, { t: 0.45, p: b }, { t: 1, p: a }];
    })(),
  },
};

// Frame-based moves (FUTURE-UPDATES item 11): generated animations cut into
// frames and laid out on one sprite sheet (cols x rows, left to right, top to
// bottom), frame 0 = start of the rep. Played at the move's tempo like the
// drawn figures. If the image fails to load, the drawn figure is shown instead.
// Sheets live in assets/exercise/ and must be added to the sw.js precache.
const FRAMES = {
  // 04/12/2026: Gemini GIF from Scott (final version), 30 frames of 640 x 360, one rep (top, down, top).
  'pressup-incline': { src: 'pressup-incline.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, first 18 frames played forward then back (34) so it loops cleanly.
  pike: { src: 'pike.webp', cols: 6, rows: 6, count: 34, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, one shoulder tap per loop (30 frames).
  planktaps: { src: 'planktaps.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, one dip per loop, knees bent (30 frames).
  'dips-bent': { src: 'dips-bent.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, one backward arm circle per loop (30 frames).
  armcircles: { src: 'armcircles.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, cat then cow, with the cow eased back (36 frames).
  catcow: { src: 'catcow.webp', cols: 6, rows: 6, count: 36, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, behind-back chest opener (replaced the doorway stretch), 30 frames.
  chestopener: { src: 'chestopener.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 04/12/2026: reach-up part of a Gemini GIF from Scott (frames 0 to 10, hold, back down), 24 frames.
  ceilingreach: { src: 'ceilingreach.webp', cols: 6, rows: 4, count: 24, w: 640, h: 360 },
  // 04/12/2026: settled part of a Gemini GIF from Scott (frames 14 to 29 and back), gentle breathing, 30 frames.
  childpose: { src: 'childpose.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 04/12/2026: Gemini GIF from Scott, chin down and up then a shoulder roll, 30 frames.
  neckrolls: { src: 'neckrolls.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, kneeling superman (bird dog), one reach per loop, 30 frames.
  kneelingsuperman: { src: 'kneelingsuperman.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, Y-T-W played forward then back (58 frames, 8 x 8 sheet).
  ytw: { src: 'ytw.webp', cols: 8, rows: 8, count: 58, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, superman lift and hold, first 18 frames forward then back (34).
  superman: { src: 'superman.webp', cols: 6, rows: 6, count: 34, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, prone chest lift (replaced snow angels), frames 0 to 19 forward then back, 38 frames at 480 x 270.
  chestlift: { src: 'chestlift.webp', cols: 8, rows: 5, count: 38, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, forearm plank breathing, frames 0 to 20 forward then back, 40 frames at 480 x 270.
  plank: { src: 'plank.webp', cols: 8, rows: 5, count: 40, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, cobra rise and hold, frames 0 to 19 forward then back, 38 frames at 480 x 270.
  cobra: { src: 'cobra.webp', cols: 8, rows: 5, count: 38, w: 640, h: 360 },
  // 05/12/2026: Gemini GIF from Scott, cross-body shoulder stretch seen from the front, 30 frames.
  crossbody: { src: 'crossbody.webp', cols: 6, rows: 5, count: 30, w: 640, h: 360 },
};

export const hasFigure = (id) => !!FIGURES[id] || !!FRAMES[id];

function mountFrames(container, id, mirror) {
  const sh = FRAMES[id];
  const url = new URL(`../assets/exercise/${sh.src}`, import.meta.url).href;
  container.innerHTML = `<div class="ex-frames" role="img" aria-hidden="true" style="aspect-ratio:${sh.w} / ${sh.h};width:min(100%, calc(42vh * ${sh.w} / ${sh.h}));margin:0 auto;background-image:url('${url}');background-size:${sh.cols * 100}% ${sh.rows * 100}%${mirror ? ';transform:scaleX(-1)' : ''}"></div>`;
  const box = container.firstElementChild;
  let fallback = null;
  let last = -1;
  let lastPhase = 0;
  const img = new Image();
  img.onerror = () => { fallback = mountRig(container, id, mirror); fallback.frame(lastPhase); };
  img.src = url;
  return {
    frame(phase) {
      lastPhase = phase;
      if (fallback) { fallback.frame(phase); return; }
      const i = Math.floor((((phase % 1) + 1) % 1) * sh.count) % sh.count;
      if (i === last) return;
      last = i;
      const x = sh.cols > 1 ? ((i % sh.cols) / (sh.cols - 1)) * 100 : 0;
      const y = sh.rows > 1 ? (Math.floor(i / sh.cols) / (sh.rows - 1)) * 100 : 0;
      box.style.backgroundPosition = `${x}% ${y}%`;
    },
    destroy() { img.onerror = null; container.innerHTML = ''; },
  };
}


function poseAt(fig, phase) {
  const fr = fig.frames;
  let i = 0;
  while (i < fr.length - 2 && phase > fr[i + 1].t) i++;
  const a = fr[i], b = fr[i + 1];
  const u = ease(Math.min(1, Math.max(0, (phase - a.t) / (b.t - a.t || 1))));
  const out = {};
  for (const k in a.p) out[k] = lerp(a.p[k], b.p[k] || a.p[k], u);
  for (const [far, near] of [['e2', 'e'], ['w2', 'w'], ['k2', 'k'], ['f2', 'f'], ['t2', 't']]) {
    if (!out[far]) out[far] = add(out[near], [3.5, -2.5]);
  }
  return out;
}

function drawRig(fig, p) {
  const out = [];
  const tint = (d) => shape(d, '', { class: 'ex-muscle' });
  const leg = (h, k, f, t, far) => {
    const skin = far ? C.skinFar : C.skin;
    out.push(shape(capsule(h, k, 8, 6), skin), shape(capsule(k, f, 6, 4.2), skin));
    out.push(shape(capsule(h, lerp(h, k, 0.55), 11, 8.6), far ? C.shortsFar : C.shorts));
    out.push(shape(capsule(f, t, 4.6, 3.8), C.shoe, { stroke: C.sole, 'stroke-width': 1.6 }));
    out.push(el('path', { d: `M${P(lerp(f, t, 0.15))}L${P(lerp(f, t, 0.75))}`, stroke: C.shirt, 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
    out.push(shape(capsule(h, lerp(h, k, 0.08), 11.2, 11), far ? C.shortsFar : C.band));
    out.push(el('path', { d: `M${P(lerp(h, k, 0.12))}L${P(lerp(h, k, 0.5))}`, stroke: '#ffffff', 'stroke-opacity': 0.35, 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
  };
  const arm = (s, e, w, far) => {
    const skin = far ? C.skinFar : C.skin;
    out.push(shape(capsule(s, e, 5.6, 4.6), skin), shape(capsule(e, w, 4.6, 3.6), skin));
    out.push(circle(w, 4.2, { fill: skin }));
    out.push(shape(capsule(s, lerp(s, e, 0.42), 8, 6.4), far ? C.shirtFar : C.shirt));
    out.push(shape(capsule(lerp(s, e, 0.36), lerp(s, e, 0.42), 6.6, 6.4), far ? C.shortsFar : C.shirtLine, { opacity: 0.55 }));
    out.push(circle(add(lerp(e, w, 1.08), [0, -1.5]), 1.9, { fill: C.skinFar }));
    if (!far && fig.muscles.includes('delt')) out.push(circle(lerp(s, e, 0.14), 5, { class: 'ex-muscle' }));
  };
  // floor shadow
  const xs = [p.s[0], p.w[0], p.f[0], p.t[0], p.hd[0]];
  const lo = Math.min(...xs), hi = Math.max(...xs);
  out.push(el('ellipse', { cx: ((lo + hi) / 2).toFixed(1), cy: 119, rx: ((hi - lo) / 2 + 6).toFixed(1), ry: 2.6, fill: '#00000022' }));

  leg(p.h, p.k2, p.f2, p.t2, true);
  arm(p.s, p.e2, p.w2, true);
  leg(p.h, p.k, p.f, p.t, false);
  out.push(circle(lerp(p.s, p.hd, 0.16), 4.6, { fill: C.shirtLine }));
  out.push(shape(capsule(lerp(p.s, p.hd, 0.2), lerp(p.s, p.hd, 0.75), 4.2, 3.8), C.skin));
  // torso: a curve through the spine middle, stopping short of the hip so the shorts show
  const end = lerp(p.s, p.h, 0.9);
  const ctrl = [2 * p.m[0] - (p.s[0] + end[0]) / 2, 2 * p.m[1] - (p.s[1] + end[1]) / 2];
  out.push(el('path', { d: `M${P(p.s)}Q${P(ctrl)} ${P(end)}`, fill: 'none', stroke: C.shirt, 'stroke-width': 22, 'stroke-linecap': 'round' }));
  const v = unit(sub(p.h, p.s));
  const frontN = fig.front === 1 ? [v[1], -v[0]] : [-v[1], v[0]];
  const bp = mul(frontN, -6.5);
  out.push(el('path', { d: `M${P(add(lerp(p.s, end, 0.15), bp))}Q${P(add(ctrl, bp))} ${P(add(lerp(p.s, end, 0.9), bp))}`, fill: 'none', stroke: C.shirtHi, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.8 }));
  if (fig.muscles.includes('chest')) {
    const fp = mul(frontN, 5.5);
    out.push(tint(capsule(add(lerp(p.s, p.h, 0.06), fp), add(lerp(p.s, p.h, 0.3), fp), 6.5, 5.5)));
  }
  if (fig.muscles.includes('back')) {
    out.push(el('path', { d: `M${P(lerp(p.s, end, 0.1))}Q${P(ctrl)} ${P(lerp(p.s, end, 0.95))}`, fill: 'none', 'stroke-width': 9, 'stroke-linecap': 'round', class: 'ex-muscle ex-muscle-line' }));
  }
  arm(p.s, p.e, p.w, false);
  if (fig.muscles.includes('tricep')) out.push(tint(capsule(lerp(p.s, p.e, 0.35), lerp(p.s, p.e, 0.9), 4, 3.4)));

  // head: short black crop, soft friendly face
  const u = unit(sub(p.hd, p.s));
  const f = fig.front === 1 ? [-u[1], u[0]] : [u[1], -u[0]];
  const fd = unit(add(mul(f, 0.85), mul(u, 0.15)));
  const at = (a, b) => add(add(p.hd, mul(fd, a)), mul(u, b));
  out.push(circle(add(sub(p.hd, mul(fd, 1.4)), mul(u, 1.7)), 8.9, { fill: C.hair }));
  out.push(circle(add(sub(p.hd, mul(u, 0.6)), mul(fd, 1.3)), 8.4, { fill: C.skin }));
  out.push(circle(at(8.9, -0.4), 1.3, { fill: C.skin }));
  out.push(circle(at(4.6, -1.8), 1.9, { fill: '#f29a86', opacity: 0.45 }));
  out.push(circle(at(6.1, 1.1), 1.05, { fill: C.eye }));
  out.push(el('path', { d: `M${P(at(4.8, 3.6))}Q${P(at(6.2, 4.7))} ${P(at(7.5, 3.8))}`, fill: 'none', stroke: C.brow, 'stroke-width': 0.8, 'stroke-linecap': 'round', opacity: 0.7 }));
  out.push(el('path', { d: `M${P(at(5.4, -3.1))}Q${P(at(6.7, -4.3))} ${P(at(7.9, -3.0))}`, fill: 'none', stroke: C.lip, 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
  const ear = add(sub(p.hd, mul(fd, 0.8)), mul(u, -0.4));
  out.push(el('ellipse', { cx: ear[0].toFixed(1), cy: ear[1].toFixed(1), rx: 1.9, ry: 2.5, fill: C.skinFar }));
  return out.join('');
}

function room(fig) {
  const [x, y, w, h] = fig.view.split(' ').map(Number);
  let s = `<rect x="${x}" y="114" width="${w}" height="${y + h - 114}" class="ex-floor"/>`;
  if (fig.prop === 'door') {
    s += `<rect x="${x}" y="${y}" width="${92 - x}" height="${114 - y}" class="ex-door" opacity=".35"/>`;
    s += `<rect x="88" y="${y}" width="7" height="${114 - y}" rx="2" class="ex-door"/>`;
  } else {
    s += '<rect x="14" y="115.5" width="212" height="5" rx="2.5" class="ex-mat"/><rect x="14" y="119" width="212" height="1.6" rx=".8" class="ex-mat-edge"/>';
  }
  // Worktop or bed edge (incline press-ups), chair (dips).
  if (fig.prop === 'bench') s += '<rect x="4" y="70" width="58" height="44" rx="3" class="ex-door" opacity=".55"/><rect x="2" y="64" width="62" height="7" rx="2.5" class="ex-door"/>';
  if (fig.prop === 'chair') s += '<rect x="16" y="20" width="6" height="48" rx="2" class="ex-door"/><rect x="16" y="66" width="48" height="6" rx="2.5" class="ex-door"/><rect x="18" y="70" width="4" height="44" class="ex-door"/><rect x="56" y="70" width="4" height="44" class="ex-door"/>';
  return s;
}

// Puts the figure for `id` into `container`. frame(phase) redraws it.
// `mirror` flips it for the second side of a one-sided move.
export function mountFigure(container, id, { mirror = false } = {}) {
  if (FRAMES[id]) return mountFrames(container, id, mirror);
  return mountRig(container, id, mirror);
}

function mountRig(container, id, mirror) {
  const fig = FIGURES[id] || FIGURES.stand;
  if (fig.kind !== 'rig') throw new Error(`Unknown figure kind ${fig.kind}`);
  const [vx, , vw] = fig.view.split(' ').map(Number);
  const flip = mirror ? ` transform="translate(${2 * vx + vw} 0) scale(-1 1)"` : '';
  container.innerHTML = `<svg class="ex-svg" viewBox="${fig.view}" aria-hidden="true"><g${flip}>${room(fig)}<g data-fig></g></g></svg>`;
  const g = container.querySelector('[data-fig]');
  let last = -1;
  const frame = (phase) => {
    const ph = Math.round((((phase % 1) + 1) % 1) * 600) / 600; // skip redraws that would not show
    if (ph === last) return;
    last = ph;
    g.innerHTML = drawRig(fig, poseAt(fig, ph));
  };
  frame(0);
  return { frame, destroy() { container.innerHTML = ''; } };
}
