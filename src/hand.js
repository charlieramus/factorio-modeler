/* The hand on a build: what is held at the cursor, and everything the pointer and the keys do to buildings. The rules are in buildedit.js; this turns gestures into plans and shows them before they are made. */
import L from './data/layout-sa.json';
import { DATA, app, building, change, current, doc, seal, seeView } from './store.js';
import { asEnd, commit, idle, locked, mirrored, partner, planMove, planPut, planRemove, planTurn, snap, spread, standing, turned } from './buildedit.js';
import { poleReach } from './check.js';
import { nameOf, recipeOf, seen } from './buildside.js';
import { choose, ask, ghost, look, onPaint, picked, spotAt, TILE, under } from './buildview.js';
import { allowed, pickBuilding, setSlot, showBar, slotAt, tellHeld } from './buildings.js';
import { say, stageBox } from './canvas.js';
import { tiles, turn } from './tiles.js';
import { $, h } from './format.js';

const site = $('#site'), ground = $('#ground'), hover = h('div', { id: 'hover', hidden: true }), hint = h('div', { id: 'nothing', hidden: true }); site.append(hover, hint);
/* brush: the item in the hand, or null. way: how the last one faced, which the next one starts with. at: the point on the ground the pointer is over. key: the tile of the keyboard's cursor, while that is in use. */
let brush = null, way = 0, at = null, key = null, act = null, space = false, tab = null;
export const busyHand = () => !!act;
const WAYS = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' }, middle = k => [k[0] + 0.5, k[1] + 0.5], here = () => key ? middle(key) : at, lower = k => nameOf(k).toLowerCase();

/* ---- making edits ---- */
/* Do a plan as one undo step. Says why when it cannot, or when only part of it could. */
function make(p, { quiet = false } = {}) {
  if (!p) return false; if (p.why) { say(p.why); return false; } const n = p.blocked.length;
  if (n && !quiet) { const [{ v, by }] = p.blocked; say(by.length ? `${n > 1 ? `${n} of these have` : `${v.b.n} has`} no room: ${by[0] ? nameOf(by[0].name).toLowerCase() + ' is in the way.' : ''}` : ''); }
  if (idle(p)) return false; const did = change(d => commit(L, d, p)); seal(); if (did && !n) say(''); return did;
}
/* A plan that only counts when all of it can be done. */
const whole = p => { if (p && p.blocked.length) { const [{ v, by }] = p.blocked; say(`There is no room: ${nameOf(by[0].name).toLowerCase()} is in the way of ${nameOf(v.name).toLowerCase()}.`); return false; } return make(p); };

/* ---- the brush ---- */
export function hold(name, more = {}) {
  if (!name) return drop(); if (!allowed(doc(), name)) return say(`${nameOf(name)} ${L.buildings[name] ? 'cannot be placed in this build.' : 'is not a building this app knows.'}`); const b = L.buildings[name], d = more.d ?? way;
  brush = { name, x: 0, y: 0, out: false, mirror: false, more: {}, ...more, d: b.d < 4 ? 0 : d - d % (16 / b.d) }; if (more.d !== undefined) way = more.d; choose(null); say(''); refresh();
}
export function drop() { brush = null; refresh(); }
const items = () => { const p = here(); if (!brush || !p) return []; if (act?.kind === 'lay' && act.path.length > 1) return spread(L, act.path.map(k => snap(L, brush, ...k)), brush); return [asEnd(L, seen(), snap(L, brush, ...p))]; };
/* What a click would do now, worked out once for each place and build. */
let kept = null; function plan() { const l = items(), s = JSON.stringify(l), d = doc(); if (!kept || kept.d !== d || kept.s !== s) kept = { d, s, l, p: planPut(L, d, l) }; return kept; }

/* Q: take up what is under the cursor, or put away what is held. */
function pipette() { if (brush) return drop(); const v = target(); if (!v) return; if (!v.b || !allowed(doc(), v.name)) return say(locked(v) ? 'Rails and trains cannot be built here.' : `${nameOf(v.name)} cannot be placed here.`); hold(v.name, { d: v.d, mirror: v.e.mirror === true, more: v.q === 'normal' ? {} : { quality: v.q } }); }
/* What a key works on: the building under the cursor, or else the selected one. */
const target = () => { const p = here(); if (p && turnedAt && String(p) === turnedAt.p) { const v = seen().list.find(o => o.e.entity_number === turnedAt.no); if (v) return v; } return (p && under(p)) || picked(); };
/* A splitter that turns can leave the tile the cursor is on. Until the cursor moves, the keys still mean the same building. */
let turnedAt = null; const stay = (v, did) => { if (did && here()) turnedAt = { p: String(here()), no: v.e.entity_number }; };
const FIXED = 'Rails and trains cannot be changed here. They stay as they are.';
function rotate(by) {
  if (brush) { const t = turned(L, brush, by); if (!t) return say(`${nameOf(brush.name)} faces every way the same.`); brush = { ...t, x: 0, y: 0 }; way = t.d; return refresh(); }
  const v = target(); if (!v) return; if (locked(v)) return say(FIXED); const p = planTurn(L, doc(), v.i, by, partner(L, seen(), v)); if (!p) return say(`${nameOf(v.name)} faces every way the same.`); stay(v, whole(p));
}
function mirror(down) {
  if (brush) { brush = { ...mirrored(L, brush, down), x: 0, y: 0 }; return refresh(); } const v = target(); if (!v) return; if (locked(v)) return say(FIXED); stay(v, whole(planMove(L, doc(), [v.i], it => mirrored(L, it, down))));
}
function remove() { const v = picked() || (key && target()); if (!v) return false; if (locked(v)) { say(FIXED); return true; } make(planRemove(L, doc(), [v.i])); return true; }

/* ---- the keyboard's cursor ---- */
function step([dx, dy], far) {
  if (!key) { const v = picked(), b = stageBox(), p = v ? [v.x, v.y] : at && !hover.dataset.gone ? at : spotAt(b.left + b.width / 2, b.top + b.height / 2); key = p.map(Math.floor); } else key = [key[0] + dx * far, key[1] + dy * far];
  hover.hidden = true; const s = seeView(), t = TILE * s.k, b = stageBox(), m = Math.max(40, t * 2), x = middle(key)[0] * t + s.x, y = middle(key)[1] * t + s.y, low = b.height - 90, by = (v, hi) => v < m ? m - v : v > hi - m ? hi - m - v : 0; const mx = by(x, b.width), my = by(y, low); if (mx || my) look({ x: s.x + mx, y: s.y + my }); refresh();
}
function enter() { if (!key) step([0, 0], 0); if (brush) return put(); const v = under(middle(key)); choose(v); }
function put() { const { p } = plan(); make(p); refresh(); }

/* ---- pointers ---- */
/* The tiles from one to the next, so that a fast pointer leaves none out. */
const between = ([a, b], [c, d]) => { const n = Math.max(Math.abs(c - a), Math.abs(d - b)); return Array.from({ length: n }, (_, k) => [Math.round(a + (c - a) * (k + 1) / n), Math.round(b + (d - b) * (k + 1) / n)]); };
const tileOf = ([x, y]) => [Math.floor(x), Math.floor(y)];
/* Buildings the pointer went over while removing. */
const sweep = k => { for (const v of [under(middle(k))]) if (v) { if (locked(v)) act.fixed = true; else act.gone.set(v.i, v); } };
site.addEventListener('pointerdown', e => {
  if (act || e.target !== ground) return; const touch = e.pointerType === 'touch', p = spotAt(e.clientX, e.clientY), common = { id: e.pointerId, cx: e.clientX, cy: e.clientY, moved: false }; at = p; key = null;
  const v = seeView(), pan = { ...common, kind: 'pan', x: v.x, y: v.y, button: e.button }; if (e.button === 1 || space) act = pan; else if (e.button === 2) { act = { ...common, kind: 'erase', gone: new Map(), last: tileOf(p) }; sweep(act.last); } else if (brush) act = { ...common, kind: 'lay', path: [p], last: tileOf(p) }; else act = pan;
  site.focus({ preventScroll: true }); site.setPointerCapture(e.pointerId); e.preventDefault(); if (!touch) hover.hidden = true; say(''); refresh();
});
site.addEventListener('pointermove', e => {
  if (act && e.pointerId !== act.id) return; const p = spotAt(e.clientX, e.clientY); at = p; if (e.pointerType !== 'touch' || act) key = null; delete hover.dataset.gone;
  if (act?.kind === 'pan') { const dx = e.clientX - act.cx, dy = e.clientY - act.cy; if (!act.moved && Math.hypot(dx, dy) < 4) return; act.moved = true; site.classList.add('pan'); return look({ x: act.x + dx, y: act.y + dy }); }
  if (act) { const to = tileOf(p); for (const k of between(act.last, to)) act.kind === 'erase' ? sweep(k) : act.path.push(middle(k)); act.last = to; return refresh(); }
  const v = e.target === ground && e.pointerType !== 'touch' && !brush ? under(p) : null; hover.hidden = !v; if (brush) refresh(); if (!v) return; const b = site.getBoundingClientRect(); hover.textContent = nameOf(v.name) + (v.recipe ? ', ' + recipeOf(v.recipe).name : ''); hover.style.left = Math.min(e.clientX - b.left + 14, b.width - hover.offsetWidth - 8) + 'px'; hover.style.top = Math.min(e.clientY - b.top + 16, b.height - hover.offsetHeight - 8) + 'px';
});
const end = e => {
  if (!act || e.pointerId !== act.id) return; const a = act, up = e.type === 'pointerup'; site.classList.remove('pan');
  if (up && a.kind === 'lay') put(); act = null; if (up && a.kind === 'erase') { if (a.gone.size) make(planRemove(L, doc(), a.gone.keys())); else if (a.fixed) say(FIXED); } if (up && a.kind === 'pan' && !a.moved && a.button === 0) choose(under(spotAt(e.clientX, e.clientY))); refresh();
};
site.addEventListener('pointerup', end); site.addEventListener('pointercancel', end); site.addEventListener('pointerleave', () => { hover.hidden = true; hover.dataset.gone = ''; if (!act && !key) { at = null; refresh(); } });
site.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { space = false; site.classList.remove('grab'); });
addEventListener('keyup', e => { if (e.key === ' ') { space = false; site.classList.remove('grab'); } });

/* ---- keys ---- */
const ARROWS = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }, WASD = { a: [1, 0], d: [-1, 0], w: [0, 1], s: [0, -1] };
/* Gives whether the key meant something here. */
export function handKey(e) {
  const k = e.key.toLowerCase(), digit = /^Digit(\d)$/.exec(e.code); if (act) { if (k !== 'escape') return true; act = null; site.classList.remove('pan'); refresh(); return true; }
  if (ARROWS[k]) step(ARROWS[k], e.ctrlKey || e.metaKey ? 5 : 1); else if (e.ctrlKey || e.metaKey) return false;
  else if (WASD[k]) { const s = seeView(); look({ x: s.x + WASD[k][0] * 80, y: s.y + WASD[k][1] * 80 }); refresh(); } else if (k === ' ') { if (e.target !== site && e.target !== document.body) return false; space = true; site.classList.add('grab'); }
  else if (k === 'enter') { if (e.target !== site && e.target !== document.body) return false; enter(); } else if (k === 'q') pipette(); else if (k === 'r') rotate(e.shiftKey ? -1 : 1); else if (k === 'h' || k === 'v') mirror(k === 'v'); else if (k === 'e' || k === 'n') list();
  else if (digit) { const n = (+digit[1] + 9) % 10; if (e.shiftKey) { const name = brush?.name || target()?.name || ''; if (name && allowed(doc(), name)) { setSlot(n, name); say(`${nameOf(name)} is in slot ${digit[1]} now.`); } } else use(n); } else if (k === 'delete' || k === 'backspace' || k === 'x') return remove(); else if (k === 'escape') { if (brush) drop(); else if (picked()) choose(null); else if (key) { key = null; refresh(); } else return false; } else return false; return true;
}
const list = () => pickBuilding(doc(), k => hold(k));
/* A slot: take up what is in it, put it away again, or keep what is held in an empty one. */
function use(k) { const name = slotAt(k); if (!name) { if (brush) setSlot(k, brush.name); else say('This slot is empty. Hold a building and click here to keep it.'); } else if (brush?.name === name) drop(); else hold(name); }

/* ---- showing it ---- */
function words() {
  if (brush) { const b = L.buildings[brush.name], faces = b.d >= 4 && WAYS[brush.d]; const { p, l } = here() ? plan() : { l: [] }, n = l.length, by = p?.blocked[0]?.by[0]; return `${nameOf(brush.name)}${brush.mirror ? ', mirrored' : ''}${faces ? b.t === 'inserter' ? `, from ${faces} to ${WAYS[(brush.d + 8) % 16]}` : ', facing ' + faces : ''}${n > 1 ? `, ${n} of them` : ''}${key ? `, at ${key.join(', ')}` : ''}${by ? `. ${nameOf(by.name)} is in the way` : p?.why ? '. ' + p.why : ''}`; }
  if (act?.kind === 'erase') return act.gone.size ? `Remove ${act.gone.size === 1 ? lower([...act.gone.values()][0].name) : act.gone.size + ' buildings'}` : 'Drag over what should go'; if (key) { const v = under(middle(key)); return `${key.join(', ')}: ${v ? nameOf(v.name) : 'nothing'}`; } return '';
}
export function refresh() {
  if (!building()) return; tellHeld(words()); if (brush || act) hover.hidden = true; const none = !seen().list.length && !brush && !key; if (hint.hidden === none) { hint.hidden = !none; if (none) hint.replaceChildren(h('div', { class: 'start' }, h('h2', {}, 'Pick a building to place'), h('p', { class: 'or' }, h('button', { type: 'button', onclick: list }, 'Every building'), 'or a slot in the bar below'), h('ul', {}, h('li', {}, h('kbd', {}, 'R'), ' turns it, ', h('kbd', {}, 'Q'), ' puts it away or takes up what you point at.'), h('li', {}, 'Click to place. Drag with the right button to remove.'), h('li', {}, 'Or paste a blueprint string from the game.')))); }
  if (shownBrush !== (brush?.name || '')) { shownBrush = brush?.name || ''; bar(); } ask();
}
let shownBrush = null; const bar = () => showBar(doc(), { use, list, held: brush?.name });
/* After any change to the build or the app. */
export function showHand() { if (tab !== current()) { tab = current(); brush = act = key = at = null; } if (brush && building() && !allowed(doc(), brush.name)) brush = null; bar(); refresh(); }

onPaint((c, view) => {
  const { X, Y, t, ink } = view, box = ([a, b, z, o], d = 0) => c.strokeRect(X(a) + d, Y(b) + d, (z - a) * t - 2 * d, (o - b) * t - 2 * d);
  /* Something that cannot stay is crossed out, so colour is not the only sign. */
  const cross = ([a, b, z, o]) => { c.fillStyle = c.strokeStyle = ink('warn'); c.globalAlpha = 0.35; c.fillRect(X(a), Y(b), (z - a) * t, (o - b) * t); c.globalAlpha = 1; c.lineWidth = Math.max(1.5, t * 0.07); c.beginPath(); c.moveTo(X(a), Y(b)); c.lineTo(X(z), Y(o)); c.moveTo(X(z), Y(b)); c.lineTo(X(a), Y(o)); c.stroke(); };
  if (act?.kind === 'erase') for (const v of act.gone.values()) cross(v.box);
  if (brush && here()) {
    const { l, p } = plan(), all = l.map(it => standing(L, it)), b = L.buildings[brush.name]; const field = (v, r, k) => { c.fillStyle = c.strokeStyle = ink(k); c.lineWidth = 1.5; const q = [v.x - r, v.y - r, v.x + r, v.y + r]; c.globalAlpha = 0.16; c.fillRect(X(q[0]), Y(q[1]), 2 * r * t, 2 * r * t); c.globalAlpha = 0.85; box(q); c.globalAlpha = 1; };
    if (b.t === 'electric-pole') { if (!app.over.poles) for (const v of seen().list) if (v.b?.t === 'electric-pole') field(v, poleReach(DATA, v).area, 'b-power'); for (const v of all) field(v, poleReach(DATA, v).area, 'b-power'); } else if (b.area) for (const v of all) field(v, b.area + (b.t === 'beacon' ? b.w / 2 : 0), b.t === 'beacon' ? 'sel' : 'b-dig');
    for (const i of p.drop) { const v = seen().list.find(o => o.i === i); c.fillStyle = ink('ground'); c.globalAlpha = 0.7; c.fillRect(X(v.box[0]), Y(v.box[1]), (v.box[2] - v.box[0]) * t, (v.box[3] - v.box[1]) * t); c.globalAlpha = 1; }
    ghost(c, all, view); c.strokeStyle = ink('sel'); c.lineWidth = 1.5; for (const v of all) box(v.box, 0.5);
    /* Where an inserter takes and drops. */
    if (b.t === 'inserter') for (const v of all) { c.setLineDash([4, 3]); for (const q of [b.pick, b.drop]) { const [x, y] = turn(q, v.d), k = [Math.floor(v.x + x), Math.floor(v.y + y)]; box([k[0], k[1], k[0] + 1, k[1] + 1], 1); } c.setLineDash([]); }
    for (const { v, by } of p.blocked) for (const [x, y] of tiles(v.b, { position: v, direction: v.d })) if (by.some(o => x < o.box[2] && x + 1 > o.box[0] && y < o.box[3] && y + 1 > o.box[1])) cross([x, y, x + 1, y + 1]);
  }
  if (key) { const [x, y] = key; for (const [k, w] of [['ground', 5], ['first', 2.5]]) { c.strokeStyle = ink(k); c.lineWidth = w; box([x, y, x + 1, y + 1], -1); } }
});
