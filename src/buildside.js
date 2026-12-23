/* What the sidebar shows for a build: how many of each building there are, and what we do not know. */
import L from './data/layout-sa.json';
import { DATA, app, building, doc, setApp } from './store.js';
import { see, tally } from './builddoc.js';
import { RULES, check } from './check.js';
import { around, beltsOf, plumbOf } from './trace.js';
import { slowed } from './rates.js';
import { gem, icon } from './icons.js';
import { h } from './format.js';

export const seen = () => see(L, doc()), faults = () => check(L, DATA, seen(), doc(), app.mode), plumbed = () => plumbOf(L, DATA, seen(), doc(), app.mode);
/* Everything against the build: what is placed wrong, and then what is too slow. */
let whole = null; export function problems() { const a = faults(), b = slowed(); if (!b.length) return a; if (whole?.a !== a || whole.b !== b) { const quiet = a.filter(p => p.level === 'quiet'); whole = { a, b, l: [...a.filter(p => p.level !== 'quiet'), ...b, ...quiet] }; } return whole.l; }
/* Checking a large build takes longer than drawing it. So it is drawn first, and checked right after, but never while a drag goes on. Until then ready() is false, and whoever shows results shows that they are being worked out. */
const SMALL = 800, settled = new WeakSet(), hears = []; let due = false, wait = () => false; export const onSettled = f => hears.push(f), holdOff = f => { wait = f; };
export function ready() { const s = seen(); if (settled.has(s)) return true; if (s.list.length <= SMALL) { settled.add(s); return true; } if (!due) { due = true; requestAnimationFrame(() => setTimeout(settle)); } return false; }
function settle() { if (building() && wait()) return setTimeout(settle, 40); due = false; if (!building()) return; const s = seen(); if (!settled.has(s)) { faults(); plumbed(); settled.add(s); } hears.forEach(f => f()); }
const n = v => v.toLocaleString('en-US');
export const nameOf = k => Object.hasOwn(L.buildings, k) ? L.buildings[k].n : k;
/* The icon for a building: that of the item that places it. */
export const faceOf = k => Object.hasOwn(L.buildings, k) && L.buildings[k].i || k;
const RECIPES = new Map([...DATA.base.recipes, ...DATA.sa.recipes].map(r => [r.id, r])), item = i => (Object.hasOwn(DATA.sa.items, i) && DATA.sa.items[i] || Object.hasOwn(DATA.base.items, i) && DATA.base.items[i] || { n: i }), known = new Map();
/* A recipe's name, its icon with that item's name, and which sides have a fluid, or just its id when we do not know it. */
export function recipeOf(id) { let v = known.get(id); if (!v) { const r = RECIPES.get(id), wet = l => l.some(([i]) => item(i).f); known.set(id, v = r ? { name: r.n, icon: (r.o[0] || [id])[0], made: item((r.o[0] || [id])[0]).n, fluids: { in: wet(r.i), out: wet(r.o) } } : { name: id, icon: id, made: id, fluids: {} }); } return v; }
export const itemOf = item, summary = () => { const c = seen().list.length; return ['▸ Build', `${n(c)} building${c === 1 ? '' : 's'}`]; };
const rows = l => h('ul', {}, l.map(([k, c]) => h('li', {}, h('div', { class: 'line' }, h('span', { class: 'pic' }, icon(faceOf(k), nameOf(k))), h('span', {}, nameOf(k)), h('b', {}, n(c))))));
const head = (t, v) => h('h3', {}, h('div', { class: 'sum' }, h('span', {}, t), h('b', {}, v)));
const SHOW = [['marks', 'Problems'], ['poles', 'Pole areas'], ['beacons', 'Beacon areas'], ['pipes', 'Pipe connections'], ['busy', 'How busy']];
/* `plan` is the plan beside it, from beside.js. `making` is what it makes and what holds it back, from making.js, with `key` for the colours of how busy it is. `faults` is the Problems section, from problems.js, and `outside` what comes in, from carried.js. */
export function buildSections(plan, making, key, faults, outside) {
  const s = seen(), all = tally(s), known = all.filter(([k]) => !s.unknown.has(k)), odd = all.filter(([k]) => s.unknown.has(k));
  return [h('div', { class: 'ticks' }, SHOW.map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', 'aria-label': 'Show ' + t.toLowerCase(), ...(app.over[k] ? { checked: true } : {}), onchange: e => setApp({ over: { ...app.over, [k]: e.target.checked } }) }), t))), key, plan.top && plan.e, making, !plan.top && plan.e, s.version && s.list.length > 0 && h('p', { class: 'why' }, `Made in Factorio ${s.version.join('.')}.${s.updated ? ' Shown with today’s names.' : ''}`), faults, outside,
    odd.length > 0 && h('section', {}, head('Not known', n(odd.reduce((t, v) => t + v[1], 0))), h('p', { class: 'why' }, 'Not in the game’s own data, so probably from a mod. They are kept, and their size is a guess.'), rows(odd)),
    s.odd > 0 && h('p', { class: 'warn' }, `${n(s.odd)} ${s.odd > 1 ? 'entries' : 'entry'} in this blueprint cannot be read as a building. Kept, but not shown.`),
    h('section', {}, head('Buildings', n(s.list.length - odd.reduce((t, v) => t + v[1], 0))), known.length ? rows(known) : h('p', { class: 'why' }, 'Nothing here.'))].filter(Boolean);
}

/* What the panel says about several. */
export function aboutMany(l) { const all = tally({ list: l }), more = all.slice(12).reduce((t, v) => t + v[1], 0); return [h('h2', {}, `${n(l.length)} buildings`), h('ul', {}, all.slice(0, 12).map(([k, c]) => h('li', {}, h('span', { class: 'pic' }, icon(faceOf(k), nameOf(k))), h('span', {}, nameOf(k)), h('b', {}, n(c))))), more > 0 && h('p', { class: 'why' }, `And ${n(more)} of other kinds.`)].filter(Boolean); }

/* ---- one building ---- */
/* What comes before and after a belt, as buildings, or for a pipe everything it is joined to, as `net`. Null for anything else. */
const PIPES = new Set(['pipe', 'pipe-to-ground', 'storage-tank', 'infinity-pipe', 'pump', 'valve']); export const isPipe = v => !!v.b && PIPES.has(v.b.t);
const lines = new WeakMap();
export function lineOf(v) { const s = seen(); if (!lines.has(s)) lines.set(s, new Map()); const kept = lines.get(s); if (kept.has(v)) return kept.get(v); const t = beltsOf(L, s), k = s.list.indexOf(v); let r = null; if (t.nodes.has(k)) { const { up, down } = around(t, k), of = l => [...l].map(i => s.list[i]); r = { up: of(up), down: of(down) }; } else if (isPipe(v) && plumbed().at.has(k)) { const p = plumbed(), all = new Set(p.at.get(k).flatMap(b => p.nets[b.net].boxes.map(o => o.k))); all.delete(k); r = { up: [], down: [...all].map(i => s.list[i]), net: true }; } kept.set(v, r); return r; }
const key = (c, t) => [h('i', { class: 'key ' + c, 'aria-hidden': 'true' }), t], count = (l, none) => l.length ? `${n(l.length)} piece${l.length > 1 ? 's' : ''}` : none;
const line = v => { const l = lineOf(v); return l && l.net ? [row(key('down', 'Joined to'), l.down.length ? `${n(l.down.length)} building${l.down.length > 1 ? 's' : ''}` : 'Nothing')] : l ? [row(key('up', 'Before it'), count(l.up, 'Starts here')), row(key('down', 'After it'), count(l.down, 'Ends here'))] : []; };
const WAYS = ['North', 'North-northeast', 'Northeast', 'East-northeast', 'East', 'East-southeast', 'Southeast', 'South-southeast', 'South', 'South-southwest', 'Southwest', 'West-southwest', 'West', 'West-northwest', 'Northwest', 'North-northwest'];
const row = (label, v) => h('div', { class: 'kv' }, h('span', {}, label), h('span', {}, v)), grade = q => q === 'normal' ? '' : q[0].toUpperCase() + q.slice(1), LEVEL = new Map(DATA.sa.quality.map(([k, at]) => [k.toLowerCase(), at]));
const things = (title, l, name) => l.length ? [h('h3', {}, title), h('ul', {}, l.map(m => h('li', {}, h('span', { class: 'pic' }, icon(m.name, name(m.name)), gem(LEVEL.get(m.q))), h('span', {}, [grade(m.q), name(m.name)].filter(Boolean).join(' ')), h('b', {}, n(m.n)))))] : [];
/* What the panel says about a building. Everything here comes from the blueprint and is only ever set as text. */
export function about(v, way = 0, shows = new Set(), fix = () => null) {
  const { b, e } = v, isModule = m => Object.hasOwn(DATA.sa.modules, m.name), side = { left: 'Left', right: 'Right' }, filter = typeof e.filter === 'string' ? e.filter : e.filter && typeof e.filter.name === 'string' ? e.filter.name : '';
  return [h('h2', {}, nameOf(v.name)), !b && h('p', { class: 'why' }, 'Not in the game’s own data, so probably from a mod. Its size is a guess.'), !ready() ? h('p', { class: 'why' }, 'Checking…') : problems().filter(p => p.of.includes(v) || p.hit?.includes(v)).slice(0, 6).map(p => [h('p', { class: p.level === 'error' ? 'warn' : 'why' }, p.level === 'quiet' ? 'It does nothing until it has a recipe.' : `${p.level === 'error' ? '▲' : '●'} ${RULES[p.rule][0]}: ${p.text}.`), fix(p)]),
    v.recipe && !shows.has('recipe') && row('Recipe', recipeOf(v.recipe).name), v.q !== 'normal' && !shows.has('quality') && row('Quality', grade(v.q)), b && b.t === 'underground-belt' && !shows.has('end') && row('End', v.out ? 'Way out' : 'Way in'),
    b && b.d > 1 && (b.t === 'inserter' ? [row('Takes from', WAYS[(v.d + (b.pick[1] < 0 ? 0 : 8)) % 16]), row('Drops to', WAYS[(v.d + (b.drop[1] < 0 ? 0 : 8)) % 16])] : row('Faces', WAYS[v.d])), e.mirror === true && row('Mirrored', 'Yes'),
    b && b.t === 'splitter' && !shows.has('splitter') && [side[e.input_priority] && row('Input priority', side[e.input_priority]), side[e.output_priority] && row(filter ? 'Filter side' : 'Output priority', side[e.output_priority]), filter && row('Filter', item(filter).n)], way ? [row(key('down', 'How it was followed'), `${n(way)} pieces`)] : ready() ? line(v) : [],
    row('Position', `${n(v.x)}, ${n(v.y)}`), b && row('Size', `${b.w} × ${b.h} tiles`), things('Modules', shows.has('modules') ? [] : v.items.filter(isModule), k => DATA.sa.modules[k].n), things('Also asks for', v.items.filter(m => !isModule(m)), k => item(k).n)].flat(Infinity).filter(Boolean);
}
