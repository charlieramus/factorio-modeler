/* The list to pick from: type to search, arrows and Enter to choose. Recipes are found by recipe, product and ingredient names; buildings.js lists buildings. */
import { D, app, building, doc, itemName, level, names } from './store.js';
import { placeAt, ruledOut } from './place.js';
import { mainItem, nodeConfig } from './flow.js';
import { isPack } from './games.js';
import { $, h } from './format.js';
import { icon } from './icons.js';
import { face } from './planets.js';

const PLAIN = r => r.k !== 'recycle';
function here(r, s) { return !ruledOut(D(), r, s.planet) && !!nodeConfig(D(), { recipe: r.id }, s) && (r.k === 'void' || r.o.some(([i]) => !D().items[i].h && i !== 'fluid-unknown')); }

/* ask: null, or { item, side } where side 'in' wants recipes that use the item and 'out' ones that make it. */
export function matches(query, ask) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), found = [];
  for (const r of D().recipes) {
    if (ask && !(ask.side === 'in' ? r.i : r.o).some(([i]) => i === ask.item)) continue;
    const name = r.n.toLowerCase(); if (r.k === 'void' && !(words.length && words.every(w => name.includes(w)))) continue;   // a pack has hundreds of these, one for nearly every item, so they wait until they are named
    const makes = r.o.flatMap(([i]) => names(i)), uses = r.i.flatMap(([i]) => names(i)), all = [name, ...makes, ...uses].join('\n');
    if (!words.every(w => all.includes(w))) continue;
    const q = words.join(' '); let score = !q ? 3 : name === q ? 0 : name.startsWith(q) ? 1 : makes.some(n => n.startsWith(q)) ? 2 : words.every(w => name.includes(w)) ? 3 : words.every(w => makes.some(n => n.includes(w))) ? 4 : 5;
    if (r.o.length === 1 && r.id === r.o[0][0]) score -= 0.5; /* the ordinary recipe before foundry and other late ones */
    if (r.k === 'recycle' && !name.startsWith(q || '-')) score += 20; else if (r.k === 'barrel' || r.k === 'spoil' || r.k === 'burn') score += 10; else if (r.k === 'void') score += 30; if (r.k === 'recycle') score += 5;
    found.push([score, r]);
  }
  return found.sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n)).map(x => x[1]);
}
const SHOW = 60;
/* What can be made on the planet of the open level. When that is nothing, or only recycling, also what other planets make: away holds [recipe, planet]. */
export function search(query, ask) {
  const { s } = placeAt(doc(), level()), all = matches(query, ask), near = all.filter(r => here(r, s)), away = []; if (near.some(PLAIN)) return { near, away };
  for (const r of all.filter(PLAIN)) { const planet = away.length < SHOW && Object.keys(D().planets).find(p => p !== s.planet && here(r, { ...s, planet: p })); if (planet) away.push([r, planet]); } return { near, away };
}

const box = $('#picker'); let done = null, rows = [], at = 0, tell = null;
export const pickerOpen = () => !box.hidden;
export function closePicker(refocus = true) { if (box.hidden) return; box.hidden = true; box.replaceChildren(); done = null; if (refocus) $(building() ? '#site' : '#stage').focus({ preventScroll: true }); }
function mark(k) { if (!rows.length) return; at = (k + rows.length) % rows.length; rows.forEach((r, j) => r.setAttribute('aria-selected', j === at)); rows[at].scrollIntoView({ block: 'nearest' }); $('#find').setAttribute('aria-activedescendant', rows[at].id); if (tell) tell(at); }
/* A list to type into, at a window position. find(query) gives what it shows, in order: { kids, value } for something to choose, with `more` for what stays in view at the end, or an element that cannot be chosen.
   about(value), when given, says more about whatever is marked, in a line below the list. pick(value) is called once. `label` names the list, `field` the box to type in and `hint` is shown in it. */
export function openList(x, y, { label, field, hint, find, pick, about }) {
  done = pick; tell = null; const foot = about && h('p', { class: 'foot', id: 'foot' }); box.setAttribute('aria-label', label); const res = h('div', { id: 'found', role: 'listbox', 'aria-label': label }); let shown = [];
  const fill = () => { const l = find(input.value); shown = l.filter(e => e.kids); rows = []; const show = e => { if (!e.kids) return e; const k = rows.length, r = h('div', { class: 'row', role: 'option', id: 'r' + k, 'aria-selected': 'false', onpointermove: () => { if (at !== k) mark(k); }, onclick: () => choose(k) }, e.kids); rows.push(r); return r; };
    const all = l.filter(e => !e.more).map(show), last = l.filter(e => e.more).map(show); res.replaceChildren(...all, ...(last.length ? [h('div', { class: 'more' }, last)] : [])); if (foot) { foot.textContent = ''; tell = k => { foot.textContent = shown[k] ? about(shown[k].value) : ''; }; } mark(0); };
  const choose = k => { const e = shown[k], f = done; if (!e) return; closePicker(); f(e.value); };
  const input = h('input', { id: 'find', type: 'text', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'found', ...(foot ? { 'aria-describedby': 'foot' } : {}), placeholder: hint, 'aria-label': field, oninput: fill,
    onkeydown: e => { e.stopPropagation(); if (e.key === 'ArrowDown') mark(at + 1); else if (e.key === 'ArrowUp') mark(at - 1); else if (e.key === 'Enter') choose(at); else if (e.key === 'Escape' || e.key === 'Tab') closePicker(); else return; e.preventDefault(); } });
  box.replaceChildren(input, res, ...(foot ? [foot] : [])); box.hidden = false; fill();
  const w = box.offsetWidth, hh = box.offsetHeight; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; box.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y)) + 'px'; input.focus({ preventScroll: true });
}

/* A recipe as a line of the list, with what goes in and what comes out. */
const pic = i => icon(i, itemName(i)); export const recipeRow = (r, value) => ({ value, kids: [pic(mainItem(r)), h('span', { class: 'rn' }, r.n), h('span', { class: 'mix' }, r.i.slice(0, 5).map(([i]) => pic(i)), h('i', {}, '→'), r.o.slice(0, 4).map(([i]) => pic(i)))] });
/* The same in words, for a pack, where every picture is a tile. */
const inWords = r => { const l = v => v.map(([i]) => itemName(i)).join(', ') || 'nothing'; return `${r.n}: ${l(r.i)} → ${l(r.o)}`; };
/* Recipes. Calls pick(recipe, planet), where planet is set only for a recipe that needs another one. more: other choices, [{ value, icon, label }], kept in view below the recipes. */
export function openPicker(x, y, ask, pick, more = []) {
  const find = query => {
    const { near: all, away } = search(query, ask), q = query.trim().toLowerCase(), others = more.filter(m => m.label.toLowerCase().includes(q)), note = t => h('p', {}, t);
    return [away.length && note(`Not on ${D().planets[placeAt(doc(), level()).planet].n}, but on another planet:`), ...away.map(([r, planet]) => ({ value: [r, planet], kids: [pic(mainItem(r)), h('span', { class: 'rn' }, r.n), h('span', { class: 'where' }, face(planet), D().planets[planet].n)] })),
      ...all.slice(0, SHOW).map(r => recipeRow(r, [r])),
      all.length > SHOW ? note(`${all.length - SHOW} more. Type to narrow it down.`) : !all.length && !away.length && note(ask ? `Nothing that ${ask.side === 'in' ? 'uses' : 'makes'} ${itemName(ask.item).toLowerCase()} matches.` : 'No recipe matches.'),
      ...others.map(m => ({ value: [m.value], more: true, kids: [pic(m.icon), h('span', { class: 'rn' }, m.label)] }))].filter(Boolean);
  };
  openList(x, y, { label: 'Add a recipe', field: 'Find a recipe', hint: ask ? `${ask.side === 'in' ? 'What uses' : 'What makes'} ${itemName(ask.item).toLowerCase()}?` : 'Find a recipe, item or ingredient', find, pick: v => pick(...v), ...(isPack(app.mode) ? { about: ([r]) => r && r.o ? inWords(r) : '' } : {}) });
}
addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target)) closePicker(false); }, true);
