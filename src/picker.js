/* The recipe picker: type to search recipe, product and ingredient names; arrows and Enter to choose. */
import { D, doc, itemName, names } from './store.js';
import { nodeConfig } from './flow.js';
import { $, h } from './format.js';
import { icon } from './icons.js';

const fits = (sc, props) => (sc || []).every(([p, lo, hi]) => (lo == null || props[p] >= lo) && (hi == null || props[p] <= hi));
function here(r, s) { const P = D().planets[s.planet]; return fits(r.sc, P.props) && (!['mine', 'gather'].includes(r.k) || P.src.includes(r.id)) && !!nodeConfig(D(), { recipe: r.id }, s) && r.o.some(([i]) => !D().items[i].h && i !== 'fluid-unknown'); }

/* ask: null, or { item, side } where side 'in' wants recipes that use the item and 'out' ones that make it. */
export function search(query, ask) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), s = doc().settings, found = [];
  for (const r of D().recipes) {
    if (ask && !(ask.side === 'in' ? r.i : r.o).some(([i]) => i === ask.item)) continue;
    const name = r.n.toLowerCase(), makes = r.o.flatMap(([i]) => names(i)), uses = r.i.flatMap(([i]) => names(i)), all = [name, ...makes, ...uses].join('\n');
    if (!words.every(w => all.includes(w))) continue;
    const q = words.join(' '); let score = !q ? 3 : name === q ? 0 : name.startsWith(q) ? 1 : makes.some(n => n.startsWith(q)) ? 2 : words.every(w => name.includes(w)) ? 3 : words.every(w => makes.some(n => n.includes(w))) ? 4 : 5;
    if (ask && ask.side === 'out' && r.id === ask.item) score -= 0.5; /* the ordinary recipe before foundry and other late ones */
    if (r.k === 'recycle' && !name.startsWith(q || '-')) score += 20; else if (r.k === 'barrel' || r.k === 'spoil' || r.k === 'burn') score += 10; if (r.k === 'recycle') score += 5;
    found.push([score, r]);
  }
  return found.sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n)).map(x => x[1]).filter(r => here(r, s));
}

const box = $('#picker'); let done = null, rows = [], at = 0, shown = [];
const SHOW = 60;
export const pickerOpen = () => !box.hidden;
export function closePicker(refocus = true) { if (box.hidden) return; box.hidden = true; box.replaceChildren(); done = null; if (refocus) $('#stage').focus({ preventScroll: true }); }
function mark(k) { if (!rows.length) return; at = (k + rows.length) % rows.length; rows.forEach((r, j) => r.setAttribute('aria-selected', j === at)); rows[at].scrollIntoView({ block: 'nearest' }); $('#find').setAttribute('aria-activedescendant', rows[at].id); }

/* Opens at a window position; calls pick(recipe) once. more: other choices, [{ value, icon, label }], kept in view below the recipes. */
export function openPicker(x, y, ask, pick, more = []) {
  done = pick; const res = h('div', { id: 'found', role: 'listbox', 'aria-label': 'Recipes' });
  const fill = () => { const all = search(input.value, ask); shown = all.slice(0, SHOW); const q = input.value.trim().toLowerCase(), others = more.filter(m => m.label.toLowerCase().includes(q)), first = shown.length; shown.push(...others);
    rows = shown.map((r, k) => h('div', { class: 'row', role: 'option', id: 'r' + k, 'aria-selected': 'false', onpointermove: () => { if (at !== k) mark(k); }, onclick: () => choose(k) }, r.label ? [icon(r.icon, itemName(r.icon)), h('span', { class: 'rn' }, r.label)] : [icon(r.o[0][0], itemName(r.o[0][0])), h('span', { class: 'rn' }, r.n), h('span', { class: 'mix' }, r.i.slice(0, 5).map(([i]) => icon(i, itemName(i))), h('i', {}, '→'), r.o.slice(0, 4).map(([i]) => icon(i, itemName(i))))]));
    res.replaceChildren(...rows.slice(0, first), ...(all.length > SHOW ? [h('p', {}, `${all.length - SHOW} more. Type to narrow it down.`)] : all.length ? [] : [h('p', {}, ask ? `Nothing here ${ask.side === 'in' ? 'uses' : 'makes'} ${itemName(ask.item).toLowerCase()} and matches. Settings has the planet.` : 'No recipe matches on this planet. Settings has the planet.')]), ...(others.length ? [h('div', { class: 'more' }, rows.slice(first))] : [])); mark(0); };
  const choose = k => { const r = shown[k], f = done; if (!r) return; closePicker(); f(r.label ? r.value : r); };
  const input = h('input', { id: 'find', type: 'text', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'found', placeholder: ask ? `${ask.side === 'in' ? 'What uses' : 'What makes'} ${itemName(ask.item).toLowerCase()}?` : 'Find a recipe, item or ingredient', 'aria-label': 'Find a recipe', oninput: fill,
    onkeydown: e => { e.stopPropagation(); if (e.key === 'ArrowDown') mark(at + 1); else if (e.key === 'ArrowUp') mark(at - 1); else if (e.key === 'Enter') choose(at); else if (e.key === 'Escape' || e.key === 'Tab') closePicker(); else return; e.preventDefault(); } });
  box.replaceChildren(input, res); box.hidden = false; fill();
  const w = box.offsetWidth, hh = box.offsetHeight; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; box.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y)) + 'px'; input.focus({ preventScroll: true });
}
addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target)) closePicker(false); }, true);
