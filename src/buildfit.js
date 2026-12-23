/* The controls in the panel that set the selected buildings: recipe, modules, quality, filters and priorities, and copying all that to others. The rules are in buildset.js, and the module slots are those of a plan, from fitting.js. */
import L from './data/layout-sa.json';
import { D, app, doc, itemName } from './store.js';
import { locked, partner, planTurn } from './buildedit.js';
import { clipOf, converted, itemsAt } from './buildgroup.js';
import { canFilter, filtersOf, giveSettings, modulesOf, planSet, recipesFor, setFilters, setModules, setQuality, setRecipe, setSplitter, splitterOf, takes } from './buildset.js';
import { nameOf, recipeOf, seen } from './buildside.js';
import { chosenAll } from './buildview.js';
import { make } from './hand.js';
import { MIXED, moduleSlot, order, shared } from './fitting.js';
import { matches, openList, recipeRow } from './picker.js';
import { say } from './canvas.js';
import { field, h, select } from './format.js';
import { icon } from './icons.js';

const old = () => seen().updated, places = l => l.map(v => v.i), itemsOf = l => [...itemsAt(L, doc(), places(l)).values()], count = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
const edit = (l, f) => make(planSet(L, doc(), places(l), f)), beside = (e, wide = 400) => { const b = e?.getBoundingClientRect(); return b ? [b.left - wide - 12 > 8 ? b.left - wide - 12 : b.left, b.top - 8] : [innerWidth / 2 - wide / 2, 130]; };
/* Quality by name in a blueprint and by number in a plan. */
const levels = () => D().quality.length > 1 && !old() ? D().quality.map(([n, at]) => [n.toLowerCase(), n, at]) : [], toLevel = q => levels().find(v => v[0] === q)?.[2] ?? 0, fromLevel = at => levels().find(v => v[2] === at)?.[0] || 'normal';

/* ---- recipe ---- */
/* Buildings that make what they are told to, when all of these can make the same. */
const makers = l => l.length > 0 && l.every(v => v.b?.t === 'assembling-machine') ? recipesFor(D(), L, l[0].name).filter(r => l.every(v => v.name === l[0].name || recipesFor(D(), L, v.name).includes(r))) : [];
export function openRecipe(from) {
  const l = chosenAll(), all = new Set(makers(l)); if (!all.size) return false; const SHOW = 60;
  openList(...beside(from), { label: 'Pick a recipe', field: 'Find a recipe', hint: `What should ${l.length > 1 ? 'these make' : 'it make'}?`, pick: id => { edit(l, it => setRecipe(D(), L, it, id, old())); }, find: q => { const hits = matches(q, null).filter(r => all.has(r)); return [...hits.slice(0, SHOW).map(r => recipeRow(r, r.id)), ...(hits.length > SHOW ? [h('p', {}, `${hits.length - SHOW} more. Type to narrow it down.`)] : hits.length ? [] : [h('p', {}, `${nameOf(l[0].name)} makes nothing like that.`)]), ...(l.some(v => v.recipe) ? [{ value: '', more: true, kids: [h('span', { class: 'hole' }), h('span', { class: 'rn' }, 'No recipe')] }] : [])]; } }); return true;
}
const recipePart = l => { const id = shared(l, v => v.recipe), r = id && id !== MIXED && recipeOf(id); return [h('h3', {}, 'Recipe'), h('button', { type: 'button', class: 'pickone', 'aria-haspopup': 'dialog', 'aria-label': `Recipe, ${id === MIXED ? 'mixed' : r ? r.name : 'none'}, change`, title: 'Enter', onclick: e => openRecipe(e.currentTarget) }, r ? [icon(r.icon, r.made), h('span', {}, r.name)] : h('span', {}, id === MIXED ? 'Mixed' : 'Pick a recipe'))]; };

/* ---- items for filters ---- */
function pickItem(from, now, set) {
  const l = Object.entries(D().items).filter(([, v]) => !v.f && !v.h).sort((a, b) => a[1].n.localeCompare(b[1].n)), SHOW = 60;
  openList(...beside(from), { label: 'Pick an item', field: 'Find an item', hint: 'Find an item', pick: set, find: q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean), hits = l.filter(([, v]) => w.every(x => v.n.toLowerCase().includes(x))).sort((a, b) => (w[0] ? !a[1].n.toLowerCase().startsWith(w[0]) - !b[1].n.toLowerCase().startsWith(w[0]) : 0)); return [...hits.slice(0, SHOW).map(([i, v]) => ({ value: i, kids: [icon(i, v.n), h('span', { class: 'rn' }, v.n)] })), ...(hits.length > SHOW ? [h('p', {}, `${hits.length - SHOW} more. Type to narrow it down.`)] : hits.length ? [] : [h('p', {}, 'No item matches.')]), ...(now ? [{ value: null, more: true, kids: [h('span', { class: 'hole' }), h('span', { class: 'rn' }, 'Empty')] }] : [])]; } });
}
const itemSlot = (label, now, set) => { const t = now === MIXED ? 'mixed' : now ? itemName(now).toLowerCase() : 'empty'; return h('button', { type: 'button', class: 'slot', 'aria-label': `${label}, ${t}`, title: t[0].toUpperCase() + t.slice(1), 'aria-haspopup': 'dialog', onclick: e => pickItem(e.currentTarget, now, set), onkeydown: e => { if (e.key !== 'Delete' && e.key !== 'Backspace') return; e.preventDefault(); e.stopPropagation(); if (now) set(null); } }, now === MIXED ? 'Mix' : now ? icon(now, itemName(now)) : h('span', { class: 'hole' })); };

/* ---- all of it ---- */
const SIDES = [['', 'None'], ['left', 'Left'], ['right', 'Right']], pick = (label, now, options, set) => field(label, select(label, now === MIXED ? 'mixed' : now, [...(now === MIXED ? [['mixed', 'Mixed']] : []), ...options], v => { if (v !== 'mixed') set(v); }));
/* The controls for some buildings of one kind, and which facts they already show, so that the panel does not say them twice. */
export function controls(l) {
  const out = [], shows = new Set(); if (!l.length || l.some(v => !v.b || locked(v) || v.name !== l[0].name)) return { out, shows }; const was = old(), all = itemsOf(l), b = l[0].b, [it] = all;
  if (makers(l).length) { out.push(...recipePart(l)); shows.add('recipe'); }
  if (levels().length && l[0].b.d > 0) { out.push(pick('Quality', shared(l, v => v.q), levels().map(([k, n]) => [k, n]), q => edit(l, i => setQuality(i, q)))); shows.add('quality'); }
  if (b.m) {
    const mods = all.map(i => modulesOf(L, i, was)), ids = order(Object.keys(D().modules).filter(id => all.some(i => takes(D(), L, i, id, was)))), show = m => m === MIXED || !m ? m : { id: m.name, q: toLevel(m.q), at: toLevel(m.q) }, at = k => show(shared(mods, m => m[k])), whole = show(shared(mods.flat(), m => m));
    const set = (k, f) => { let no = 0; edit(l, i => { const now = modulesOf(L, i, was), next = now.map((m, j) => { if (k !== null && j !== k) return m; const o = f(m && { id: m.name, q: toLevel(m.q) }); return o && { name: o.id, q: fromLevel(o.q ?? 0) }; }); if (next.some(m => m && !takes(D(), L, i, m.name, was))) { no++; return i; } return setModules(D(), L, i, next, was); }); if (no) say(`${count(no, 'building')} cannot take that.`); };
    out.push(h('h3', {}, 'Modules'), h('div', { class: 'slots' }, mods[0].map((_, k) => moduleSlot('Module slot ' + (k + 1), at(k), ids, f => set(k, f))), b.m > 1 && moduleSlot('Fill all', whole, ids, f => set(null, f), 'Fill all'))); shows.add('modules');
  }
  if (canFilter(L, it, was)) {
    const f = all.map(i => filtersOf(L, i, was)), any = f.some(x => x.slots.some(Boolean)); out.push(h('h3', {}, 'Filters'), h('div', { class: 'slots' }, f[0].slots.map((_, k) => itemSlot('Filter ' + (k + 1), shared(f, x => x.slots[k]), v => edit(l, i => { const x = filtersOf(L, i, was); return setFilters(L, i, x.slots.map((o, j) => j === k ? v : o), x.not, was); })))), any && pick('Moves', shared(f, x => x.not ? 'not' : 'only'), [['only', 'Only these'], ['not', 'All but these']], v => edit(l, i => setFilters(L, i, filtersOf(L, i, was).slots, v === 'not', was))));
  }
  if (b.t === 'splitter') { const s = all.map(i => splitterOf(i, was)), set = o => edit(l, i => setSplitter(i, o, was)), f = shared(s, x => x.filter); out.push(pick('Input priority', shared(s, x => x.in), SIDES, v => set({ in: v })), pick(f && f !== MIXED ? 'Filter side' : 'Output priority', shared(s, x => x.out), SIDES, v => set({ out: v })), h('div', { class: 'field' }, h('span', {}, 'Filter'), itemSlot('Splitter filter', f, v => set({ filter: v || '' })))); shows.add('splitter'); }
  if (b.t === 'underground-belt' && l.length === 1) { out.push(pick('End', l[0].out ? 'out' : 'in', [['in', 'Way in'], ['out', 'Way out']], () => { const [v] = l; make(planTurn(L, doc(), v.i, 1, partner(L, seen(), v))); })); shows.add('end'); }
  return { out: out.filter(Boolean), shows };
}

/* ---- copying settings ---- */
let kept = null; export const hasSettings = () => !!kept;
export function copySettings(l = chosenAll()) { const v = l.find(o => o.b && !locked(o)); if (!v) return say(l.length ? 'This has no settings to copy.' : 'Select a building first, or point at one.'); kept = clipOf(L, doc(), [v.i]); say(`Copied the settings of ${nameOf(v.name).toLowerCase()}. Shift+click a building to paste them.`); }
export function pasteSettings(l = chosenAll()) {
  if (!kept) return say('Copy settings first, with Shift and the right button, or Shift+C.'); if (!l.length) return say('Select a building first, or point at one.'); const from = converted(L, kept, old()).clip.items[0], can = i => app.mode === 'sa' || !i.more.recipe || D().recipes.some(r => r.id === i.more.recipe); if (!can(from)) return say('What it makes is not in this build’s game.');
  let n = 0; const did = edit(l, it => { const to = giveSettings(D(), L, it, from, old()); if (to !== it) n++; return to; }); say(did ? `Pasted settings onto ${count(n, 'building')}.` : n ? 'They already had these settings.' : `${l.length > 1 ? 'None of these' : nameOf(l[0].name)} can take the settings of ${nameOf(from.name).toLowerCase()}.`);
}
