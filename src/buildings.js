/* Choosing what to build: the list of buildings, and the quick bar of ten at the bottom of a build. */
import base from './data/layout-base.json';
import L from './data/layout-sa.json';
import { app, building, setApp } from './store.js';
import { isOld } from './blueprint.js';
import { placeable } from './buildedit.js';
import { KIND } from './buildview.js';
import { faceOf, nameOf } from './buildside.js';
import { openList, pickerOpen } from './picker.js';
import { $, h } from './format.js';
import { icon } from './icons.js';

const GROUPS = { belt: 'Belts', hand: 'Inserters', make: 'Making things', dig: 'Digging and pumping', pipe: 'Pipes', power: 'Power', store: 'Storage', wire: 'Circuits and lamps', war: 'Defence', other: 'Other' };
/* Undergrounds and splitters are asked for by many names. */
const ALSO = { 'transport-belt': 'conveyor', 'electric-pole': 'power pole', 'assembling-machine': 'assembler', container: 'box', beacon: 'module effect' };
/* The buildings of the open build's game. A blueprint from 1.1 cannot hold what came later. */
const own = doc => app.mode === 'base' || isOld(doc.blueprint) ? base.buildings : L.buildings;
export const allowed = (doc, k) => Object.hasOwn(own(doc), k) && placeable(L.buildings[k]);
const order = ([a, x], [b, y]) => a.length && (KINDS.indexOf(x.t) - KINDS.indexOf(y.t) || (x.s || 0) - (y.s || 0) || x.w * x.h - y.w * y.h || x.n.localeCompare(y.n, 'en', { numeric: true }) || a.localeCompare(b)), KINDS = Object.keys(KIND);
export function pickBuilding(doc, pick) {
  const all = Object.entries(own(doc)).filter(([k]) => allowed(doc, k)).sort(order), box = $('#work').getBoundingClientRect();
  const find = query => { const words = query.toLowerCase().split(/\s+/).filter(Boolean), l = all.filter(([, b]) => { const text = `${b.n} ${b.t.replace(/-/g, ' ')} ${ALSO[b.t] || ''} ${GROUPS[KIND[b.t] || 'other']}`.toLowerCase(); return words.every(w => text.includes(w)); }), q = words.join(' '), rank = ([, b]) => { const n = b.n.toLowerCase(); return !q ? 0 : n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3; }; l.sort((a, b) => rank(a) - rank(b)); /* what was typed in full comes first, "inserter" before "bulk inserter" */ if (!l.length) return [h('p', {}, 'No building matches.')];
    const row = ([k, b]) => ({ value: k, kids: [icon(faceOf(k), b.n), h('span', { class: 'rn' }, b.n), h('span', { class: 'where' }, `${b.w} × ${b.h}`)] }); const best = g => Math.min(9, ...l.filter(([, b]) => (KIND[b.t] || 'other') === g).map(rank)); return Object.entries(GROUPS).sort((a, b) => best(a[0]) - best(b[0])).flatMap(([g, name]) => { const some = l.filter(([, b]) => (KIND[b.t] || 'other') === g); return some.length ? [h('p', { class: 'group-name' }, name), ...some.map(row)] : []; }); };
  openList(box.left + box.width / 2 - 200, box.top + 60, { label: 'Pick a building', field: 'Find a building', hint: 'Find a building', find, pick });
}

/* ---- the quick bar ---- */
const bar = $('#bar'), slots = h('div', { class: 'slots', role: 'group', 'aria-label': 'Quick bar' }), held = h('p', { id: 'held', role: 'status' }); bar.append(held, slots);
export const slotAt = k => app.slots[app.mode][k];
export const setSlot = (k, name) => setApp({ slots: { ...app.slots, [app.mode]: app.slots[app.mode].map((v, j) => j === k ? name : v) } });
/* What the line above the bar says: what is in the hand, or what the keyboard's cursor is on. */
export const tellHeld = t => { if (held.textContent !== t) held.textContent = t; };
/* on: { use(slot), list(), held } with the name of the building in the hand. */
export function showBar(doc, on) {
  bar.hidden = !building(); if (bar.hidden) return; const at = document.activeElement, had = slots.contains(at) ? [...slots.children].indexOf(at) : -1;
  slots.replaceChildren(h('button', { type: 'button', class: 'slot all', title: 'Every building (E)', 'aria-label': 'Every building', 'aria-haspopup': 'dialog', onclick: () => pickerOpen() || on.list() }, h('b', { 'aria-hidden': 'true' }, 'E')), ...app.slots[app.mode].map((name, k) => { const key = String((k + 1) % 10), can = name && allowed(doc, name), label = name ? nameOf(name) : 'empty';
    return h('button', { type: 'button', class: 'slot', 'aria-pressed': String(!!name && on.held === name), 'aria-label': `Slot ${key}, ${label}`, 'aria-disabled': name && !can ? 'true' : null, title: name ? can ? `${label} (${key}). Right-click to empty it` : `${label} is not in this game` : on.held ? `Put ${nameOf(on.held).toLowerCase()} here (Shift+${key})` : 'Empty. Hold a building and click here to keep it', onclick: () => on.use(k), oncontextmenu: e => { e.preventDefault(); setSlot(k, ''); }, onkeydown: e => { if (e.key !== 'Delete' && e.key !== 'Backspace') return; e.preventDefault(); e.stopPropagation(); setSlot(k, ''); } }, name && icon(faceOf(name), nameOf(name)), h('small', { 'aria-hidden': 'true' }, key)); }));
  if (had >= 0) slots.children[had].focus({ preventScroll: true });
}
