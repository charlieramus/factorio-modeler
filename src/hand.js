/* The hand on a build: what is held at the cursor, and everything the pointer and the keys do to buildings. The rules are in buildedit.js and buildgroup.js; this turns gestures into plans and shows them before they are made.
   A drag changes nothing until it ends. So it is one undo step, and nothing is checked while it goes on. */
import L from './data/layout-sa.json';
import { DATA, app, building, change, current, doc, seal, seeView } from './store.js';
import { fromString, toString } from './blueprint.js';
import { MOST, clean, see } from './builddoc.js';
import { asEnd, idle, locked, mirrored, partner, planMove, planPut, planRemove, planTurn, snap, spread, standing, turned } from './buildedit.js';
import { apply, blueprintOf, boxOf, clipOf, converted, flip, itemsAt, layLine, layPairs, layPoles, lineFrom, lineTo, moveBy, pivotOf, planItems, planPaste, planTier, spin } from './buildgroup.js';
import { poleReach } from './check.js';
import { holdOff, nameOf, recipeOf, seen } from './buildside.js';
import { busyOf } from './rates.js';
import { linked } from './link.js';
import { choose, ask, chosenAll, chooseMany, ghost, look, onPaint, picked, spotAt, TILE, under } from './buildview.js';
import { allowed, pickBuilding, setSlot, showBar, slotAt, tellHeld } from './buildings.js';
import { copySettings, hasSettings, openRecipe, pasteSettings } from './buildfit.js';
import { openString } from './open.js';
import { say, stageBox } from './canvas.js';
import { tiles, turn } from './tiles.js';
import { $, h } from './format.js';

const site = $('#site'), ground = $('#ground'), hover = h('div', { id: 'hover', hidden: true }), hint = h('div', { id: 'nothing', hidden: true }); site.append(hover, hint);
/* brush: the item in the hand, or a group of them as { items, wires, grab, from }, or null. A group is held by the tile `grab`, and `from` has the places of its buildings when it is being moved instead of copied.
   way: how the last one faced, which the next one starts with. at: the point on the ground the pointer is over. key: the tile of the keyboard's cursor, while that is in use. act: the drag going on. */
let brush = null, way = 0, at = null, key = null, act = null, space = false, tab = null;
const WAYS = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' }, middle = k => [k[0] + 0.5, k[1] + 0.5], here = () => key ? middle(key) : at, lower = k => nameOf(k).toLowerCase(), count = n => `${n.toLocaleString('en-US')} building${n === 1 ? '' : 's'}`;
const tileOf = ([x, y]) => [Math.floor(x), Math.floor(y)], FIXED = 'Rails and trains cannot be changed here. They stay as they are.', can = k => allowed(doc(), k), pairOf = v => partner(L, seen(), v);

/* ---- making edits ---- */
/* Do a plan as one undo step. Says why when it cannot, or when only part of it could. */
export function make(p) {
  if (!p) return false; if (p.why) { say(p.why); return false; } const n = p.blocked.length;
  if (n) { const [{ v, by }] = p.blocked; say(`${n > 1 ? `${n} of these have` : `${nameOf(v.name)} has`} no room: ${lower(by[0].name)} is in the way.`); }
  if (idle(p) && !p.wires?.length) return false; const did = change(d => apply(L, DATA, d, p)); seal(); if (did && !n) say(''); return did;
}
/* A plan that only counts when all of it can be done. */
const whole = p => { if (p && !p.why && p.blocked.length) { const [{ v, by }] = p.blocked; say(`There is no room: ${lower(by[0].name)} is in the way of ${lower(v.name)}.`); return false; } return make(p); };

/* ---- the brush ---- */
export function hold(name, more = {}) {
  if (!name) return drop(); if (!can(name)) return say(`${nameOf(name)} ${L.buildings[name] ? 'cannot be placed in this build.' : 'is not a building this app knows.'}`); const b = L.buildings[name], d = more.d ?? way;
  brush = { name, x: 0, y: 0, out: false, mirror: false, more: {}, ...more, d: b.d < 4 ? 0 : d - d % (16 / b.d) }; if (more.d !== undefined) way = more.d; choose(null); say(''); refresh();
}
export function drop() { brush = null; refresh(); }
const LINES = new Set(['transport-belt', 'pipe', 'heat-pipe', 'wall']), UNDER = new Set(['underground-belt', 'pipe-to-ground']);
/* What is in the hand, where it would go now. */
function items() {
  const p = here(); if (!brush || !p) return []; if (brush.items) { const [x, y] = tileOf(p); return moveBy(brush.items, x - brush.grab[0], y - brush.grab[1]); }
  if (act?.kind !== 'lay' || act.path.length < 2) return [asEnd(L, seen(), snap(L, brush, ...p))]; const t = L.buildings[brush.name].t, from = tileOf(act.path[0]), to = tileOf(act.path.at(-1));
  if (from[0] === to[0] && from[1] === to[1] && act.line.pts.length === 1) return [asEnd(L, seen(), snap(L, brush, ...p))];
  return LINES.has(t) ? layLine(L, brush, act.line) : UNDER.has(t) ? layPairs(L, doc(), brush, from, to) : t === 'electric-pole' ? layPoles(L, DATA, doc(), brush, act.path) : spread(L, act.path.map(k => snap(L, brush, ...k)));
}
/* What a click would do now, worked out once for each tile, brush and build. */
let kept = null; function plan() {
  const p = here(), k = p && (brush.items ? tileOf(p) : [Math.round(p[0] * 2), Math.round(p[1] * 2)]).join() + '/' + (act?.path?.length || 0), d = doc(); if (kept && kept.d === d && kept.k === k && kept.brush === brush) return kept;
  const l = items(); return kept = { d, k, brush, l, p: brush.from ? planItems(L, d, new Map(brush.from.map((i, j) => [i, l[j]]))) : brush.items ? planPaste(L, d, l, brush.wires) : planPut(L, d, l) };
}
/* Put down what is in the hand. A group goes down whole or not at all, unless `anyway`. */
function put(anyway) {
  const { p, l } = plan(), moving = brush.from; if (brush.items && !anyway || moving) { if (whole(p) || moving && !p.blocked.length && !p.why) { if (moving) { brush = null; chooseMany(moving.map(i => seen().list.find(v => v.i === i)).filter(Boolean)); } } } else make(p);
  if (brush && !brush.items && act?.path?.length > 1 && LINES.has(L.buildings[brush.name].t) && l.length) { way = l.at(-1).d; brush = { ...brush, d: L.buildings[brush.name].d < 4 ? 0 : way }; } refresh();
}
/* Hold a group at the tile in its middle, or at the one it was taken by. */
function holdMany(l, wires, from = null, grab = null) { const [a, b, z, o] = boxOf(L, l); brush = { items: l, wires, from, grab: grab || tileOf([(a + z) / 2, (b + o) / 2]) }; if (!from) choose(null); refresh(); }

/* ---- what the keys work on ---- */
/* Everything waits for the end of a drag. */
holdOff(() => !!act);
const target = () => { const p = here(); if (p && turnedAt && String(p) === turnedAt.p) { const v = seen().list.find(o => o.e.entity_number === turnedAt.no); if (v) return v; } return (p && under(p)) || picked(); };
/* A splitter that turns can leave the tile the cursor is on. Until the cursor moves, the keys still mean the same building. */
let turnedAt = null; const stay = (v, did) => { if (did && here()) turnedAt = { p: String(here()), no: v.e.entity_number }; };
/* Several selected buildings come before what is under the cursor; one comes after it. */
const some = () => { const l = chosenAll(); if (l.length > 1) return l; const v = target(); return v ? [v] : []; };
/* The point a selection turns around, kept until something else is selected or it is moved. */
let pivot = null;
function rotate(by) {
  if (brush?.items) { const r = spin(L, brush.items, by, middle(brush.grab)); if (r.why) return say(r.why); brush = { ...brush, items: r.items }; return refresh(); }
  if (brush) { const t = turned(L, brush, by); if (!t) return say(`${nameOf(brush.name)} faces every way the same.`); brush = { ...t, x: 0, y: 0 }; way = t.d; return refresh(); }
  const l = some(); if (!l.length) return; if (l.length > 1) return group(l, (all, who) => { if (pivot?.who !== who || pivot.box !== String(boxOf(L, all))) pivot = { who, at: pivotOf(L, all) }; return spin(L, all, by, pivot.at); }, (all, who) => { pivot = { who, at: pivot.at, box: String(boxOf(L, all)) }; });
  const [v] = l; if (locked(v)) return say(FIXED); const p = planTurn(L, doc(), v.i, by, pairOf(v)); if (!p) return say(`${nameOf(v.name)} faces every way the same.`); stay(v, whole(p));
}
function mirror(down) {
  if (brush?.items) { const r = flip(L, brush.items, down); if (r.why) return say(r.why); brush = { ...brush, items: r.items }; return refresh(); }
  if (brush) { brush = { ...mirrored(L, brush, down), x: 0, y: 0 }; return refresh(); } const l = some(); if (!l.length) return; if (l.length > 1) return group(l, all => flip(L, all, down)); const [v] = l; if (locked(v)) return say(FIXED); stay(v, whole(planMove(L, doc(), [v.i], it => mirrored(L, it, down))));
}
/* Do something to where the buildings of a group are. */
function group(l, f, after) { const m = itemsAt(L, doc(), l.map(v => v.i)), all = [...m.values()], who = [...m.values()].map(it => it.no).join(); if (!all.length) return say(FIXED); const r = f(all, who); if (r.why) return say(r.why); if (whole(planItems(L, doc(), new Map([...m.keys()].map((i, j) => [i, r.items[j]]))))) after?.(r.items, who); }
export function removeSome() { const l = chosenAll().length ? chosenAll() : key || at ? some() : []; if (!l.length) return false; const p = planRemove(L, doc(), l.map(v => v.i)); if (idle(p)) say(FIXED); else make(p); return true; }
export function tier(by) {
  const l = some(); if (!l.length) return; const p = planTier(L, doc(), l.map(v => v.i), by, can, pairOf); if (idle(p) && !p.blocked.length) return say(`${l.length > 1 ? 'None of these has' : `${nameOf(l[0].name)} has`} a ${by > 0 ? 'higher' : 'lower'} tier${app.mode === 'base' ? ' in the base game' : ''}.`); const n = p.set.size; if (whole(p)) say(`${count(n)} ${by > 0 ? 'upgraded' : 'downgraded'}.`);
}
/* Q: take up what is under the cursor, or put away what is held. */
function pipette() { if (brush) return drop(); const v = target(); if (!v) return; if (!v.b || !can(v.name)) return say(locked(v) ? 'Rails and trains cannot be built here.' : `${nameOf(v.name)} cannot be placed here.`); hold(v.name, { d: v.d, mirror: v.e.mirror === true, more: v.q === 'normal' ? {} : { quality: v.q } }); }
/* M: take up what is selected, to put it somewhere else. */
export function carry(grab = null) { const l = some(), m = itemsAt(L, doc(), l.map(v => v.i)); if (!l.length) return; if (!m.size) return say(FIXED); chooseMany(l); if (!grab && !here()) { const [a, b, z, o] = boxOf(L, [...m.values()]); key = tileOf([(a + z) / 2, (b + o) / 2]); } holdMany([...m.values()], [], [...m.keys()], grab || tileOf(here())); }

/* ---- copying ----
   What was copied is kept here with everything in it, and goes on the clipboard as a blueprint string, so that it can be pasted into the game. */
let clip = null, copied = '', failed = false;
export function copySome(cut) {
  const l = some(); if (!l.length) return false; const c = clipOf(L, doc(), l.map(v => v.i)); if (!c.items.length) { say(FIXED); return true; } clip = c; copied = ''; failed = false; const left = c.left ? ` ${count(c.left)} of rails and trains stayed behind.` : '';
  toString({ blueprint: blueprintOf(L, DATA, c) }).then(t => { copied = t; return navigator.clipboard.writeText(t); }).then(() => say(`${cut ? 'Cut' : 'Copied'} ${count(c.items.length)}. Paste here, in another build or in the game.${left}`)).catch(() => { failed = true; say(`${cut ? 'Cut' : 'Copied'} ${count(c.items.length)}, but only for pasting in this tab: the browser did not allow the clipboard.${left}`); });
  if (cut) make(planRemove(L, doc(), l.map(v => v.i))); return true;
}
function holdClip(c) {
  const old = seen().updated, { clip: k, lost } = converted(L, c, old), l = k.items.filter(it => !Object.hasOwn(L.buildings, it.name) || can(it.name)), out = k.items.length - l.length; if (!l.length) return say(`None of this can be placed in ${old ? 'a blueprint from Factorio 1.1' : 'the base game'}.`);
  holdMany(l, k.wires); if (!here()) step([0, 0], 0); say([out > 0 && `${count(out)} left out: not in this build’s game.`, lost && `This comes from ${c.old ? 'an older' : 'a newer'} version of the game, so circuit settings${old ? ' and quality' : ''} were left out.`].filter(Boolean).join(' '));
}
/* Paste into a build. One blueprint goes in the hand; a book, or one too large to hold, opens as it does anywhere else. */
export async function pasteHere(text, isPrint) {
  if (clip && (text.trim() === copied || failed || !isPrint)) return holdClip(clip); if (!isPrint) return; const to = current(), r = await fromString(text); if (r.error) return say(r.error); if (to !== current()) return; const [f] = r.found; if (r.found.length > 1 || f.count > MOST / 10) return openString(text);
  const d = clean({ blueprint: f.blueprint }), c = clipOf(L, d, see(L, d).list.map(v => v.i)); if (!c.items.length) return openString(text); holdClip(c); if (c.left) say(`${count(c.left)} of rails and trains left out. File, Open blueprint opens all of it in a tab.`);
}

/* ---- the keyboard's cursor ---- */
let anchor = null;
function step([dx, dy], far, wide = false) {
  const from = key; if (!key) { const v = picked(), b = stageBox(), p = v ? [v.x, v.y] : at && !hover.dataset.gone ? at : spotAt(b.left + b.width / 2, b.top + b.height / 2); key = tileOf(p); } else key = [key[0] + dx * far, key[1] + dy * far];
  hover.hidden = true; const s = seeView(), t = TILE * s.k, b = stageBox(), m = Math.max(40, t * 2), x = middle(key)[0] * t + s.x, y = middle(key)[1] * t + s.y, low = b.height - 90, by = (v, hi) => v < m ? m - v : v > hi - m ? hi - m - v : 0; const mx = by(x, b.width), my = by(y, low); if (mx || my) look({ x: s.x + mx, y: s.y + my });
  if (brush && !brush.items && (wide || act)) { act ||= { kind: 'lay', keys: true, path: [middle(from || key)], line: lineFrom(from || key), last: from || key }; extend(key); } else if (wide && !brush) { anchor ||= from || key; chooseMany(inBox(anchor, key)); } else anchor = null; refresh();
}
function enter() { if (!key && !brush && chosenAll().length && openRecipe()) return; if (!key) step([0, 0], 0); if (brush) { put(); act = null; return refresh(); } const v = under(middle(key)); if (v && v === picked() && openRecipe()) return; choose(v); }

/* ---- pointers ---- */
/* The tiles from one to the next, so that a fast pointer leaves none out. */
const between = ([a, b], [c, d]) => { const n = Math.max(Math.abs(c - a), Math.abs(d - b)); return Array.from({ length: n }, (_, k) => [Math.round(a + (c - a) * (k + 1) / n), Math.round(b + (d - b) * (k + 1) / n)]); };
/* Buildings the pointer went over while removing. */
const sweep = k => { const v = under(middle(k)); if (v) { if (locked(v)) act.fixed = true; else act.gone.set(v.i, v); } };
function extend(to) { for (const k of between(act.last, to)) if (act.kind === 'erase') sweep(k); else { act.path.push(middle(k)); act.line = lineTo(act.line, k); } act.last = to; }
const inBox = (p, q) => { const [a, b, z, o] = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]) + 1, Math.max(p[1], q[1]) + 1]; return seen().list.filter(v => v.box[0] < z && v.box[2] > a && v.box[1] < o && v.box[3] > b); };
/* What a box would select, with what was selected before when it adds to that. */
const boxed = () => { const l = inBox(act.from, act.last); return act.add ? [...new Set([...act.add, ...l])] : l; };
site.addEventListener('pointerdown', e => {
  if (act?.keys) act = null; if (act || e.target !== ground) return; const touch = e.pointerType === 'touch', p = spotAt(e.clientX, e.clientY), t = tileOf(p), v = seeView(), common = { id: e.pointerId, cx: e.clientX, cy: e.clientY, moved: false, last: t }, more = e.ctrlKey || e.metaKey; at = p; key = anchor = null;
  if (e.button === 1 || space || touch && !brush) act = { ...common, kind: 'pan', x: v.x, y: v.y, tap: e.button === 0 && !space }; else if (e.button === 2 && e.shiftKey && !brush) { const v = under(p); copySettings(v ? [v] : []); return e.preventDefault(); } else if (e.button === 2) { act = { ...common, kind: 'erase', gone: new Map() }; sweep(t); } else if (brush?.items) act = { ...common, kind: 'drop', anyway: e.shiftKey };
  else if (brush) act = { ...common, kind: 'lay', path: [p], line: lineFrom(t) }; else { const on = under(p); act = { ...common, kind: !more && on && chosenAll().includes(on) ? 'lift' : 'box', from: t, add: more ? chosenAll() : null, shift: e.shiftKey }; }
  site.focus({ preventScroll: true }); site.setPointerCapture(e.pointerId); e.preventDefault(); hover.hidden = true; say(''); refresh();
});
site.addEventListener('pointermove', e => {
  if (act && !act.keys && e.pointerId !== act.id) return; const p = spotAt(e.clientX, e.clientY); if (act?.keys) return; at = p; if (e.pointerType !== 'touch' || act) key = null; delete hover.dataset.gone; const to = tileOf(p);
  if (act && !act.moved) { if (Math.hypot(e.clientX - act.cx, e.clientY - act.cy) >= 4) act.moved = true; else if (act.kind !== 'lay' && act.kind !== 'erase') return; }
  if (act?.kind === 'pan') { site.classList.add('pan'); return look({ x: act.x + e.clientX - act.cx, y: act.y + e.clientY - act.cy }); }
  if (act?.kind === 'lift') { const from = act.from; act.kind = 'drop'; act.lifted = true; carry(from); } if (act) { if (act.kind === 'box') act.last = to; else if (act.kind !== 'drop') extend(to); return refresh(); }
  const v = e.target === ground && e.pointerType !== 'touch' && !brush ? under(p) : null; hover.hidden = !v; if (brush) refresh(); if (!v) return; const b = site.getBoundingClientRect(); hover.textContent = nameOf(v.name) + (v.recipe ? ', ' + recipeOf(v.recipe).name : '') + ((e_ => e_ ? ': ' + e_.says.join(', ') : '')(busyOf(v))); hover.style.left = Math.min(e.clientX - b.left + 14, b.width - hover.offsetWidth - 8) + 'px'; hover.style.top = Math.min(e.clientY - b.top + 16, b.height - hover.offsetHeight - 8) + 'px';
});
const end = e => {
  if (!act || e.pointerId !== act.id) return; const a = act, up = e.type === 'pointerup', p = spotAt(e.clientX, e.clientY); site.classList.remove('pan'); if (up) at = p;
  if (up && (a.kind === 'lay' || a.kind === 'drop')) put(a.anyway); const l = up && a.kind === 'box' && a.moved ? boxed() : null; act = null; if (a.lifted && brush) brush = null;
  if (up && a.kind === 'erase') { if (a.gone.size) make(planRemove(L, doc(), a.gone.keys())); else if (a.fixed) say(FIXED); } if (l) chooseMany(l);
  else if (up && !a.moved && (a.kind === 'box' || a.kind === 'lift' || a.tap)) { const v = under(p); if (a.shift && v && hasSettings()) pasteSettings([v]); else if (a.add) chooseMany(!v ? a.add : a.add.includes(v) ? a.add.filter(o => o !== v) : [...a.add, v]); else choose(v); } refresh();
};
site.addEventListener('pointerup', end); site.addEventListener('pointercancel', end); site.addEventListener('pointerleave', () => { hover.hidden = true; hover.dataset.gone = ''; if (!act && !key) { at = null; refresh(); } });
site.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { space = false; site.classList.remove('grab'); });
addEventListener('keyup', e => { if (e.key === ' ') { space = false; site.classList.remove('grab'); } });

/* ---- keys ---- */
const ARROWS = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }, WASD = { a: [1, 0], d: [-1, 0], w: [0, 1], s: [0, -1] };
/* Gives whether the key meant something here. */
export function handKey(e) {
  const k = e.key.toLowerCase(), digit = /^Digit(\d)$/.exec(e.code), cmd = e.ctrlKey || e.metaKey, ours = e.target === site || e.target === document.body;
  if (act && k === 'escape') { if (act.lifted) brush = null; act = null; site.classList.remove('pan'); refresh(); return true; } if (act && !(act.keys && (ARROWS[k] || k === 'enter'))) return true;
  if (ARROWS[k]) step(ARROWS[k], cmd ? 5 : 1, e.shiftKey); else if (cmd) { if (k === 'a') { chooseMany(seen().list); return true; } if (k !== 'c' && k !== 'x' || String(getSelection())) return false; return copySome(k === 'x'); }
  else if (WASD[k]) { const s = seeView(); look({ x: s.x + WASD[k][0] * 80, y: s.y + WASD[k][1] * 80 }); refresh(); } else if (k === ' ') { if (!ours) return false; space = true; site.classList.add('grab'); }
  else if (k === 'enter') { if (!ours) return false; enter(); } else if (e.shiftKey && (k === 'c' || k === 'v')) (k === 'c' ? copySettings : pasteSettings)(some()); else if (k === 'q') pipette(); else if (k === 'r') rotate(e.shiftKey ? -1 : 1); else if (k === 'h' || k === 'v') mirror(k === 'v'); else if (k === 'e' || k === 'n') list(); else if (k === 'u') tier(e.shiftKey ? -1 : 1); else if (k === 'm') { if (!brush) carry(); }
  else if (digit) { const n = (+digit[1] + 9) % 10; if (e.shiftKey) { const name = brush?.name || (!brush && target()?.name) || ''; if (name && can(name)) { setSlot(n, name); say(`${nameOf(name)} is in slot ${digit[1]} now.`); } } else use(n); } else if (k === 'delete' || k === 'backspace' || k === 'x') return removeSome(); else if (k === 'escape') { if (brush) drop(); else if (chosenAll().length) choose(null); else if (key) { key = null; refresh(); } else return false; } else return false; return true;
}
const list = () => pickBuilding(doc(), k => hold(k));
/* A slot: take up what is in it, put it away again, or keep what is held in an empty one. */
function use(k) { const name = slotAt(k); if (!name) { if (brush?.name) setSlot(k, brush.name); else say('This slot is empty. Hold a building and click here to keep it.'); } else if (brush?.name === name) drop(); else hold(name); }

/* ---- the panel for several ---- */
const button = (t, key, f) => h('button', { type: 'button', title: key, 'aria-label': t, onclick: f }, t);
/* What can be done to what is selected. */
export const deeds = () => { const l = chosenAll(); return [h('div', { class: 'acts' }, button('Copy', 'Ctrl+C', () => copySome(false)), button('Cut', 'Ctrl+X', () => copySome(true)), button('Move', 'M', () => { key = null; at = null; carry(); site.focus({ preventScroll: true }); })), h('div', { class: 'acts' }, button('Turn', 'R', () => rotate(1)), button('Mirror', 'H, or V for top to bottom', () => mirror(false)), button('Delete', 'Delete', removeSome)), h('div', { class: 'acts' }, button('Copy settings', 'Shift+C, or Shift and the right button', () => copySettings()), button('Paste settings', 'Shift+V, or Shift+click', () => pasteSettings())), l.some(v => v.b?.up || Object.values(L.buildings).some(b => b.up === v.name)) && h('div', { class: 'acts' }, button('Upgrade', 'U', () => tier(1)), button('Downgrade', 'Shift+U', () => tier(-1)))].filter(Boolean); };

/* ---- showing it ---- */
function words() {
  if (brush?.items) { const { p } = here() ? plan() : {}, by = p?.blocked[0]?.by[0]; return `${brush.from ? 'Moving' : 'Pasting'} ${count(brush.items.length)}${key ? `, at ${key.join(', ')}` : ''}${by ? `. ${nameOf(by.name)} is in the way` : p?.why ? '. ' + p.why : ''}`; }
  if (brush) { const b = L.buildings[brush.name], { p, l } = here() ? plan() : { l: [] }, n = l.length, by = p?.blocked[0]?.by[0], d = n > 1 && LINES.has(b.t) ? l.at(-1).d : brush.d, faces = b.d >= 4 && WAYS[d]; return `${nameOf(brush.name)}${brush.mirror ? ', mirrored' : ''}${faces && !(n > 1 && UNDER.has(b.t)) ? b.t === 'inserter' ? `, from ${faces} to ${WAYS[(d + 8) % 16]}` : ', facing ' + faces : ''}${n > 1 ? `, ${n} of them` : ''}${key ? `, at ${key.join(', ')}` : ''}${by ? `. ${nameOf(by.name)} is in the way` : p?.why ? '. ' + p.why : ''}`; }
  if (act?.kind === 'erase') return act.gone.size ? `Remove ${act.gone.size === 1 ? lower([...act.gone.values()][0].name) : count(act.gone.size)}` : 'Drag over what should go'; if (act?.kind === 'box' && act.moved) return `Select ${count(boxed().length)}`; if (key) { const v = under(middle(key)), n = chosenAll().length; return `${key.join(', ')}: ${v ? nameOf(v.name) + ((e_ => e_ ? ', ' + e_.says.join(', ') : '')(busyOf(v))) : 'nothing'}${n > 1 ? `, ${n} selected` : ''}`; } return '';
}
export function refresh() {
  if (!building()) return; tellHeld(words()); if (brush || act) hover.hidden = true; const none = !seen().list.length && !brush && !key; if (hint.hidden === none) { hint.hidden = !none; if (none) hint.replaceChildren(h('div', { class: 'start' }, h('h2', {}, 'Pick a building to place'), h('p', { class: 'or' }, h('button', { type: 'button', onclick: list }, 'Every building'), 'or a slot in the bar below'), h('ul', {}, h('li', {}, h('kbd', {}, 'R'), ' turns it, ', h('kbd', {}, 'Q'), ' puts it away or takes up what you point at.'), h('li', {}, 'Click to place, or drag to lay a line. Drag with the right button to remove.'), h('li', {}, linked() ? 'What your plan still needs is listed under Plan, each with a Place button.' : 'Or paste a blueprint string from the game.')))); }
  if (shownBrush !== (brush?.name || '')) { shownBrush = brush?.name || ''; bar(); } ask();
}
let shownBrush = null; const bar = () => showBar(doc(), { use, list, held: brush?.name });
/* After any change to the build or the app. */
export function showHand() {
  if (tab !== current()) { tab = current(); brush = act = key = at = anchor = null; } if (brush && building() && (brush.name ? !can(brush.name) : brush.from && brush.from.some((i, j) => doc().blueprint.entities[i]?.entity_number !== brush.items[j].no))) brush = null; bar(); refresh();
}

onPaint((c, view) => {
  const { X, Y, t, ink } = view, box = ([a, b, z, o], d = 0) => c.strokeRect(X(a) + d, Y(b) + d, (z - a) * t - 2 * d, (o - b) * t - 2 * d), fill = ([a, b, z, o]) => c.fillRect(X(a), Y(b), (z - a) * t, (o - b) * t), near = ([a, b, z, o]) => X(z) > 0 && X(a) < view.w && Y(o) > 0 && Y(b) < view.h;
  /* Something that cannot stay is crossed out, so colour is not the only sign. */
  const cross = q => { if (!near(q)) return; const [a, b, z, o] = q; c.fillStyle = c.strokeStyle = ink('warn'); c.globalAlpha = 0.35; fill(q); c.globalAlpha = 1; c.lineWidth = Math.max(1.5, t * 0.07); c.beginPath(); c.moveTo(X(a), Y(b)); c.lineTo(X(z), Y(o)); c.moveTo(X(z), Y(b)); c.lineTo(X(a), Y(o)); c.stroke(); };
  if (act?.kind === 'erase') for (const v of act.gone.values()) cross(v.box);
  if (act?.kind === 'box' && act.moved) { const [p, q] = [act.from, act.last], r = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]) + 1, Math.max(p[1], q[1]) + 1]; c.fillStyle = c.strokeStyle = ink('sel'); c.lineWidth = 2; for (const v of boxed()) if (near(v.box)) box(v.box, 1); c.globalAlpha = 0.12; fill(r); c.globalAlpha = 1; c.setLineDash([6, 4]); box(r); c.setLineDash([]); }
  if (brush && here()) {
    const { l, p } = plan(), all = l.map(it => standing(L, it)).filter(Boolean), b = brush.name && L.buildings[brush.name]; const field = (v, r, k) => { const q = [v.x - r, v.y - r, v.x + r, v.y + r]; if (!near(q)) return; c.fillStyle = c.strokeStyle = ink(k); c.lineWidth = 1.5; c.globalAlpha = 0.16; fill(q); c.globalAlpha = 0.85; box(q); c.globalAlpha = 1; };
    if (b?.t === 'electric-pole') { if (!app.over.poles) for (const v of seen().list) if (v.b?.t === 'electric-pole') field(v, poleReach(DATA, v).area, 'b-power'); for (const v of all) field(v, poleReach(DATA, v).area, 'b-power'); } else if (b?.area) for (const v of all) field(v, b.area + (b.t === 'beacon' ? b.w / 2 : 0), b.t === 'beacon' ? 'sel' : 'b-dig');
    /* What goes away or is on the move fades where it stands. */
    if (p.drop.size || brush.from) { const from = new Set(brush.from || p.drop); c.fillStyle = ink('ground'); c.globalAlpha = 0.7; for (const v of seen().list) if (from.has(v.i) && near(v.box)) fill(v.box); c.globalAlpha = 1; }
    ghost(c, all, view); c.strokeStyle = ink('sel'); c.lineWidth = 1.5; for (const v of all) if (near(v.box)) box(v.box, 0.5);
    /* Where an inserter takes and drops. */
    if (b?.t === 'inserter') for (const v of all) { c.setLineDash([4, 3]); for (const q of [b.pick, b.drop]) { const [x, y] = turn(q, v.d), k = [Math.floor(v.x + x), Math.floor(v.y + y)]; box([k[0], k[1], k[0] + 1, k[1] + 1], 1); } c.setLineDash([]); }
    for (const { v, by } of p.blocked) { if (!near(v.box)) continue; for (const [x, y] of tiles(v.b || { w: 1, h: 1 }, { position: v, direction: v.d })) if (by.some(o => x < o.box[2] && x + 1 > o.box[0] && y < o.box[3] && y + 1 > o.box[1])) cross([x, y, x + 1, y + 1]); }
  }
  if (key) { const [x, y] = key; for (const [k, w] of [['ground', 5], ['first', 2.5]]) { c.strokeStyle = ink(k); c.lineWidth = w; box([x, y, x + 1, y + 1], -1); } }
});
