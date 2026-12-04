// Morning exercise figures (Scott, 04/12/2026): our own flat illustrated
// figure, drawn in SVG and moved by joint positions. No images or clips.
//
// Built to be swapped out. The player only uses mountFigure(el, id), which
// returns { frame(phase), destroy() }, where phase runs 0 to 1 through one rep
// or breath. To replace a move later (a better drawing, a Lottie file, a
// short clip), register a different kind for that id in FIGURES: the player,
// timings and routine data stay as they are. Unknown ids show the standing
// placeholder, so a routine never breaks for a missing drawing.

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

export const hasFigure = (id) => !!FIGURES[id];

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
  return s;
}

// Puts the figure for `id` into `container`. frame(phase) redraws it.
export function mountFigure(container, id) {
  const fig = FIGURES[id] || FIGURES.stand;
  if (fig.kind !== 'rig') throw new Error(`Unknown figure kind ${fig.kind}`);
  container.innerHTML = `<svg class="ex-svg" viewBox="${fig.view}" aria-hidden="true">${room(fig)}<g></g></svg>`;
  const g = container.querySelector('g');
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
